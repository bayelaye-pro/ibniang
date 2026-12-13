import { ConcentrixLogo } from './ConcentrixLogo';

interface FooterProps {
  onNavigate?: (href: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate(href);
  };

  return (
    <footer className="bg-[#06142b] text-blue-100 border-t border-blue-900">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-blue-900">
          <div className="md:col-span-5 space-y-3">
            <ConcentrixLogo variant="light" />
            <p className="text-sm text-blue-200 max-w-sm leading-relaxed">
              Restaurant d’entreprise, comptoir de saison et service traiteur interne du campus
              Concentrix.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2 text-sm">
            <h3 className="font-semibold text-white">Navigation</h3>
            <ul className="space-y-1.5">
              <li>
                <a
                  href="#la-carte"
                  onClick={(e) => handleLinkClick(e, '#la-carte')}
                  className="hover:text-white transition-colors"
                >
                  La Carte du Jour
                </a>
              </li>
              <li>
                <a
                  href="#reserver"
                  onClick={(e) => handleLinkClick(e, '#reserver')}
                  className="hover:text-white transition-colors"
                >
                  Réservations
                </a>
              </li>
              <li>
                <a
                  href="#administration"
                  onClick={(e) => handleLinkClick(e, '#administration')}
                  className="hover:text-white transition-colors"
                >
                  Espace Administrateur
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2 text-sm">
            <h3 className="font-semibold text-white">Campus Concentrix</h3>
            <p className="text-blue-200">Bâtiment Atrium · Niveau Rez-de-Jardin</p>
            <p className="text-blue-200">Déjeuner : Lundi – Vendredi, 11h45 – 14h30</p>
            <p className="text-blue-200">table@concentrix-campus.fr</p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-blue-300">
          <p>
            © 2026 Concentrix Restauration d’Entreprise. Tous droits réservés. ·{' '}
            <span className="text-[#ff7a18] font-medium">
              © 2026 Niang DevOps. Tous droits réservés.
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}
