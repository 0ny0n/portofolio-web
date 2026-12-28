import { SECTIONS, type SectionId } from "@/lib/sections";

type Props = {
  active: number;
  onSelect: (id: SectionId) => void;
};

/** Shows the current section. On phones it only indicates; the menu navigates. */
export function SectionRail({ active, onSelect }: Props) {
  return (
    <nav
      aria-label="Page sections"
      className="pointer-events-none fixed right-0 top-1/2 z-40 -translate-y-1/2 md:pointer-events-auto md:right-2 lg:right-4"
    >
      <ul className="flex flex-col">
        {SECTIONS.map((section, index) => (
          <li key={section.id}>
            <button
              type="button"
              aria-label={section.label}
              aria-current={index === active ? "location" : undefined}
              onClick={() => onSelect(section.id)}
              className="section-rail-item group"
            >
              <span className="section-rail-label" aria-hidden="true">
                {section.label}
              </span>
              <span className="section-rail-dash" />
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
