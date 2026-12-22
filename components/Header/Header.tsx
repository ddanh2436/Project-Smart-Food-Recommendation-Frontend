// components/Header/Header.tsx
"use client";
import React, { useState, useRef, useEffect } from "react"; 
import "./Header.css";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { useAuth } from "@/app/contexts/AuthContext"; 
import Image from "next/image";
import Link from 'next/link';
import { logout } from '@/app/lib/api';
import { authHref } from '@/app/lib/returnTo';
import { requestChatDrawer } from '@/app/lib/chatEvents';
import { dictionaries, type Dict } from '@/app/lib/i18n';

// --- Icons (Giữ nguyên) ---
const DropdownArrow = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 12 15 18 9"></polyline>
  </svg>
);
const UserIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
    <circle cx="12" cy="7" r="4"></circle>
  </svg>
);
const LogoutIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
    <polyline points="16 17 21 12 16 7"></polyline>
    <line x1="21" y1="12" x2="9" y2="12"></line>
  </svg>
);

// Eager, and sized to a flag's 3:2: lazy loading left the language button
// empty while the page settled, and a 20x20 box squashed both flags.
const FLAG_STYLE = { width: 24, height: 16, objectFit: "cover" as const, borderRadius: 2 };
const USFlag = () => (
    <Image src="/assets/image/flags/us.png" alt="English" width={24} height={16} loading="eager" style={FLAG_STYLE} />
);
const VNFlag = () => (
    <Image src="/assets/image/flags/vn.png" alt="Tiếng Việt" width={24} height={16} loading="eager" style={FLAG_STYLE} />
);

const LogoutModalIcon = () => (
  <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"></circle>
    <path d="M16 16s-1.5-2-4-2-4 2-4 2"></path>
    <line x1="9" y1="9" x2="9.01" y2="9"></line>
    <line x1="15" y1="9" x2="15.01" y2="9"></line>
  </svg>
);

const LogoutModal: React.FC<{ T: Dict; onConfirm: () => void; onCancel: () => void }> = ({ T, onConfirm, onCancel }) => (
    <div className="modal-overlay" onClick={onCancel}>
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon-wrapper">
                <LogoutModalIcon />
            </div>
            <h2 className="modal-title">{T.auth.logoutConfirmTitle}</h2>
            <p className="modal-message">{T.auth.logoutConfirmMsg}</p>
            
            <div className="modal-actions">
                <button className="btn-cancel-logout" onClick={onCancel}>
                    {T.auth.logoutCancel}
                </button>
                <button className="btn-confirm-logout" onClick={onConfirm}>
                    {T.auth.logoutYes}
                </button>
            </div>
        </div>
    </div>
);

const navItems = [
    { key: "home", href: "/" },
    { key: "restaurants", href: "/restaurants" },
    { key: "aboutUs", href: "/about-us" },
];

const Header: React.FC = () => {
  const router = useRouter();
  const { user, setUser, isLoading, currentLang, setLang, T } = useAuth();
  
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);
  // Phone menu. The nav links are hidden below 768px and there was nothing
  // in their place, so on a phone the pages could not be reached from here.
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pathname = usePathname();
  // Close it on navigation. Adjusted during render rather than in an effect, so
  // the new page is never painted with the menu still over it.
  const [menuPathname, setMenuPathname] = useState(pathname);
  if (menuPathname !== pathname) {
    setMenuPathname(pathname);
    setIsMenuOpen(false);
  }
  useEffect(() => {
    if (!isMenuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMenuOpen]);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false); 
  const [showLogoutModal, setShowLogoutModal] = useState(false); 

  const userDropdownRef = useRef<HTMLDivElement>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userDropdownRef.current && !userDropdownRef.current.contains(event.target as Node)) {
        setIsUserDropdownOpen(false);
      }
      if (langDropdownRef.current && !langDropdownRef.current.contains(event.target as Node)) {
        setIsLangDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /**
   * Switch language.
   *
   * `setLang` from AuthContext now owns persistence and the change event. This
   * function used to write its own 'vi'/'en' value to a second storage key and
   * fire its own event, which is why the header and the rest of the app could
   * end up showing different languages.
   */
  const handleLangSwitch = (lang: 'en' | 'vn') => {
    setLang(lang);
    setIsLangDropdownOpen(false);
    // Confirmed in the language just selected, not the one being left.
    const next = lang === 'en' ? 'en' : 'vn';
    toast.success(
      next === 'en'
        ? dictionaries.en.nav.switchedEn
        : dictionaries.vi.nav.switchedVi
    );
  };

  /**
   * Log out on the server as well as locally.
   *
   * This only cleared localStorage before, so the refresh token stayed valid in
   * the database for its full 7-day lifetime — a token captured from a shared
   * machine kept working long after the user thought they had signed out.
   * `logout()` calls POST /auth/logout, which clears the stored hash, and
   * clears local tokens even if that request fails.
   */
  const handleConfirmLogout = async () => {
    setShowLogoutModal(false);
    setIsUserDropdownOpen(false);
    await logout();
    setUser(null);
    toast.success(T.auth.logoutSuccess);
    router.push("/");
  };

  // The sign-in page sends the user back here afterwards.
  const handleLoginClick = () => {
    router.push(authHref(window.location.pathname + window.location.search));
  };

  return (
    <>
      <header className="header-container">
        {/* 1. Logo */}
        <div className="header-logo">
          <Link href="/">
            <Image 
              src="/assets/image/logo.png"
              alt="Logo" 
              className="logo-image"
              width={93}
              height={64}
            />
          </Link>
        </div>

        {/* 2. Khối bên phải */}
        <div className="header-right-side">
          
          {/* Navigation */}
          <nav className="header-nav">
            <ul>
              {navItems.map((item) => (
                <li key={item.key}>
                  <Link href={item.href}>
                    {T.nav[item.key as keyof typeof T.nav]} 
                  </Link>
                </li>
              ))}
              
              {/* Nút Chatbot AI */}
              <li>
                {/* Opens the chat drawer on this page; only navigates to the
                    full-page chat where there is no drawer, or on a
                    modified click (new tab). */}
                <Link 
                  href="/chatbot" 
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                    if (requestChatDrawer()) event.preventDefault();
                  }}
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '6px',
                    color: '#facc15',
                    fontWeight: 600,
                    textShadow: '0 0 10px rgba(250, 204, 21, 0.2)'
                  }}
                  className="hover:opacity-80 transition-opacity"
                >
                  <span style={{ fontSize: '1.2rem' }}>🤖</span> 
                  {T.nav.chatbot}
                </Link>
              </li>

            </ul>
          </nav>

          {/* Language Selector */}
          <div className="language-selector-wrapper" ref={langDropdownRef}>
            <button 
              className="language-toggle-button"
              onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)}
            >
              {currentLang === 'en' ? <USFlag /> : <VNFlag />}
              <DropdownArrow />
            </button>

            {isLangDropdownOpen && (
              <div className="dropdown-menu">
                <button 
                  className="dropdown-item" 
                  onClick={() => handleLangSwitch('en')}
                  disabled={currentLang === 'en'}
                >
                  <USFlag /> {T.nav.langEnglish}
                </button>
                <button 
                  className="dropdown-item" 
                  onClick={() => handleLangSwitch('vn')}
                  disabled={currentLang === 'vn'}
                >
                  <VNFlag /> {T.nav.langVietnamese}
                </button>
              </div>
            )}
          </div>

          {/* 2b. User Profile / Login Button */}
          <div className="header-login">
            {isLoading ? (
              <div className="loading-skeleton" style={{width: 100, height: 40, borderRadius: 20, background: 'rgba(255,255,255,0.2)'}}></div>
            ) : user ? (
              <div className="user-dropdown-wrapper" ref={userDropdownRef}>
                <button 
                  className="user-toggle-button" 
                  onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                >
                  {user.picture ? (
                    <Image
                      src={user.picture}
                      alt={user.username || 'User'}
                      width={32} 
                      height={32}
                      className="user-avatar"
                      // Google URLs and uploaded (inline) pictures both skip
                      // the optimiser, which accepts neither.
                      unoptimized
                    />
                  ) : (
                    <div className="user-avatar-placeholder">
                      {user.username?.charAt(0).toUpperCase() || 'U'}
                    </div>
                  )}
                  <span className="user-name">
                    {user.username?.split(' ')[0] || 'Profile'}
                  </span>
                  <DropdownArrow />
                </button>

                {isUserDropdownOpen && (
                  <div className="dropdown-menu user-menu">
                    <Link href="/profile" className="dropdown-item" onClick={() => setIsUserDropdownOpen(false)}>
                      <UserIcon />
                      {T.nav.profile}
                    </Link>
                    <div className="dropdown-divider"></div>
                    <button className="dropdown-item logout-item" onClick={() => setShowLogoutModal(true)}>
                      <LogoutIcon />
                      {T.nav.logout}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button onClick={handleLoginClick} className="header-auth-button">
                <span className="label-full">{T.nav.loginSignup}</span>
                <span className="label-short">{T.nav.loginShort}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            className={`header-menu-btn ${isMenuOpen ? "is-open" : ""}`}
            aria-label={T.nav.menu}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>

      {isMenuOpen && (
        <div className="mobile-menu-backdrop" onClick={() => setIsMenuOpen(false)}>
          <nav
            id="mobile-menu"
            className="mobile-menu"
            aria-label={T.nav.menu}
            onClick={(event) => event.stopPropagation()}
          >
            <ul>
              {navItems.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className={pathname === item.href ? "is-current" : ""}
                    onClick={() => setIsMenuOpen(false)}
                  >
                    {T.nav[item.key as keyof typeof T.nav]}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/chatbot"
                  className="mobile-menu__ai"
                  onClick={(event) => {
                    setIsMenuOpen(false);
                    if (requestChatDrawer()) event.preventDefault();
                  }}
                >
                  🤖 {T.nav.chatbot}
                </Link>
              </li>
              {user && (
                <li>
                  <Link href="/profile" onClick={() => setIsMenuOpen(false)}>
                    {T.nav.profile}
                  </Link>
                </li>
              )}
            </ul>
          </nav>
        </div>
      )}

      {showLogoutModal && (
          <LogoutModal 
              T={T} 
              onConfirm={handleConfirmLogout} 
              onCancel={() => setShowLogoutModal(false)}
          />
      )}
    </>
  );
};

export default Header;