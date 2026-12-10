import { ArrowRight } from 'lucide-react';
import { DishImage } from './DishImage';

const HIGHLIGHTS = [
  {
    title: 'Approvisionnement local',
    detail: 'Producteurs partenaires à moins de 120 km',
  },
  {
    title: 'Service continu',
    detail: 'Ouvert du lundi au vendredi, 11h45 – 14h30',
  },
  {
    title: 'Livraison interne',
    detail: 'Plateaux réunion livrés en salle sous 30 min',
  },
  {
    title: 'Cuisine sur site',
    detail: 'Brigade de 12 cuisiniers et pâtisserie maison',
  },
];

export function HeroSection() {
  return (
    <section
      id="accueil"
      className="bg-gradient-to-b from-[#081a38] via-[#0b2247] to-[#0b2247] border-b border-blue-800/80"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left editorial proposition */}
          <div className="lg:col-span-5 flex flex-col justify-between py-2">
            <div>
              <p className="text-sm font-semibold text-blue-300 mb-4">
                Campus Concentrix · Restauration d’entreprise
              </p>
              <h1
                className="animate-title-float font-display font-semibold tracking-tight text-[#ff7a18] leading-[1.08] mb-5 drop-shadow-[0_12px_22px_rgba(3,10,28,0.65)]"
                style={{
                  fontSize: 'clamp(2.25rem, 3.8vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                La table Concentrix, cuisinée chaque matin.
              </h1>
              <p className="text-base text-blue-100 leading-relaxed max-w-[46ch] mb-8">
                Une cuisine de saison préparée sur place pour les collaborateurs et invités du
                campus : déjeuners à l’assiette et commandes au comptoir.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <a
                href="#la-carte"
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 shadow-lg shadow-slate-950/30"
              >
                <span>Découvrir la carte du jour</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right hero visual */}
          <div className="lg:col-span-7">
            <DishImage
              src="/src/assets/images/hero_concentrix_dining_1796624746072.jpg"
              alt="Grande salle de restauration du campus Concentrix avec comptoir de cuisine ouverte"
              aspectClass="aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[400px]"
              className="rounded-xl border border-blue-800/80 shadow-2xl shadow-slate-950/40"
            />
          </div>
        </div>

        {/* Full-width 4-column service strip below hero split */}
        <div className="mt-10 pt-8 border-t border-blue-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {HIGHLIGHTS.map((item) => (
            <div key={item.title} className="flex flex-col gap-1">
              <h2 className="font-sans text-sm font-semibold text-white">{item.title}</h2>
              <p className="text-sm text-blue-200">{item.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
