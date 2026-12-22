import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { ConcentrixLogo } from './ConcentrixLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  cartCount: number;
  onOpenCart: () => void;
  activeView: 'campus' | 'admin';
  onNavigate: (href: string) => void;
}

const NAV_LINKS = [
  { href: '#la-carte', label: 'La Carte' },
  { href: '#reserver', label: 'RESERVER' },
  { href: '#administration', label: 'Administration' },
];

export function Navbar({ cartCount, onOpenCart, activeView, onNavigate }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(href);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#f97316]/95 backdrop-blur-sm border-b border-orange-600/80">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Brand wordmark & Concentrix emblem */}
        <a
          href="#accueil"
          onClick={(e) => handleLinkClick(e, '#accueil')}
          className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-950 rounded-sm"
        >
          <ConcentrixLogo
            variant="dark"
            wordmarkClassName="bg-[#0fc2a8] border-[#1a676d] text-[#09297a]"
          />
        </a>

        {/* Zone 2: Single-line navigation links */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-3 text-sm font-semibold text-white"
        >
          {NAV_LINKS.map((link) => {
            const isAdminActive = link.href === '#administration' && activeView === 'admin';
            const isReserveLink = link.href === '#reserver';
            return (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleLinkClick(e, link.href)}
                aria-current={isAdminActive ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 px-3.5 py-1.5 rounded-lg bg-[#0b2247] hover:bg-[#1e3a8a] text-white hover:text-white transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950 ${
                  isReserveLink ? 'nav-reserver-btn' : ''
                } ${isAdminActive ? 'ring-2 ring-white/80 font-bold' : ''}`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Install action & primary CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton className="hidden sm:inline-flex" />

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Ouvrir mon plateau (${cartCount} article${cartCount > 1 ? 's' : ''})`}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-white bg-[#0b2247] hover:bg-[#1e3a8a] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Mon Plateau</span>
            <span
              data-testid="cart-count"
              className="font-mono text-xs tabular-nums bg-white/20 px-1.5 py-0.5 rounded"
            >
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Fermer le menu de navigation' : 'Ouvrir le menu de navigation'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-slate-950 hover:bg-orange-400/60 rounded-lg transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navigation mobile"
          className="md:hidden border-t border-orange-600/80 bg-[#fb923c] px-4 py-3 flex flex-col gap-2"
        >
          {NAV_LINKS.map((link) => {
            const isAdminActive = link.href === '#administration' && activeView === 'admin';
            const isReserveLink = link.href === '#reserver';
            return (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleLinkClick(e, link.href)}
                aria-current={isAdminActive ? 'page' : undefined}
                className={`py-2.5 px-3.5 text-sm font-semibold bg-[#0b2247] hover:bg-[#1e3a8a] text-white rounded-lg transition-colors ${
                  isReserveLink ? 'nav-reserver-btn' : ''
                } ${isAdminActive ? 'ring-2 ring-white/80 font-bold' : ''}`}
              >
                {link.label}
              </a>
            );
          })}
          <PWAInstallButton className="sm:hidden justify-center py-2.5" />
        </nav>
      )}
    </header>
  );
}
