export const pastelPalette = {
  pink: {
    name: "Pastel Pink",
    hex: "#F8DFE9",
    className: "bg-pastel-pink",
    ink: "#4D2D3D",
  },
  lavender: {
    name: "Lavender",
    hex: "#E8E1FA",
    className: "bg-pastel-lavender",
    ink: "#3B3054",
  },
  blue: {
    name: "Baby Blue",
    hex: "#DFECFA",
    className: "bg-pastel-blue",
    ink: "#263F59",
  },
  mint: {
    name: "Mint Green",
    hex: "#DDF1E8",
    className: "bg-pastel-mint",
    ink: "#244A3A",
  },
  cream: {
    name: "Cream",
    hex: "#FFF8EC",
    className: "bg-pastel-cream",
    ink: "#322933",
  },
  peach: {
    name: "Peach",
    hex: "#FCE8D8",
    className: "bg-pastel-peach",
    ink: "#543824",
  },
} as const;

export type PastelColorKey = keyof typeof pastelPalette;
