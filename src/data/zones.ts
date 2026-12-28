export type Zone = {
  id: string;
  name: string;
  description: string;
  pricePerHour: number;
  capacity: string;
  icon: string;
  accent: string;
};

export const zones: Zone[] = [
  {
    id: "pc-gaming",
    name: "PC Gaming",
    description:
      "Puestos de alto rendimiento con monitores de alta frecuencia para competir sin lag.",
    pricePerHour: 6,
    capacity: "1 jugador por puesto",
    icon: "🖥️",
    accent: "from-fuchsia-500/25 to-violet-500/10",
  },
  {
    id: "consolas",
    name: "Consolas",
    description:
      "Sofás, pantallas grandes y los últimos lanzamientos para jugar en compañía.",
    pricePerHour: 8,
    capacity: "Hasta 4 jugadores",
    icon: "🎮",
    accent: "from-cyan-500/25 to-blue-500/10",
  },
  {
    id: "vr",
    name: "Realidad virtual",
    description:
      "Experiencias VR inmersivas con espacio seguro y ayuda para empezar en minutos.",
    pricePerHour: 14,
    capacity: "1 jugador por sesión",
    icon: "🥽",
    accent: "from-emerald-500/25 to-teal-500/10",
  },
  {
    id: "simuladores",
    name: "Simuladores",
    description:
      "Cabinas de conducción con volante, pedales y pantallas envolventes.",
    pricePerHour: 12,
    capacity: "1 piloto por cabina",
    icon: "🏎️",
    accent: "from-amber-500/25 to-orange-500/10",
  },
];
