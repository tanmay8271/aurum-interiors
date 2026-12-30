// Inspiration photos: free-to-use stock photos from Pexels (https://www.pexels.com/license/).
// They show ideas and are NOT Aurum projects; the site labels them that way.
export const px = (id, w = 900) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

export const inspiration = [
  {
    id: "kitchens",
    label: "Kitchens",
    photos: [
      { src: px(1643384), alt: "White wooden modular kitchen" },
      { src: px(3926542), alt: "Modular kitchen design" },
      { src: px(19345426), alt: "Modern kitchen interior" },
      { src: px(6487940), alt: "Kitchen with cabinets and a counter with chairs" },
    ],
  },
  {
    id: "living",
    label: "Living rooms and TV units",
    photos: [
      { src: px(19866408), alt: "TV and cabinets in a living room" },
      { src: px(6527054), alt: "TV and minimalist furniture in a modern apartment" },
      { src: px(39828921), alt: "Modern living room with minimalist decor" },
    ],
  },
  {
    id: "wardrobes",
    label: "Wardrobes and bedrooms",
    photos: [
      { src: px(32331030), alt: "Modern minimalist bedroom wardrobe design" },
      { src: px(19899089), alt: "White walls and a wardrobe in a bedroom" },
      { src: px(6758770), alt: "Modern bedroom with a table next to the bed and a wardrobe" },
    ],
  },
  {
    id: "ceilings",
    label: "Ceilings and lighting",
    photos: [
      { src: px(27171338), alt: "Modern ceiling with wooden and metallic elements and geometric lights" },
      { src: px(6251578), alt: "Ceiling with a linear pattern and embedded lights" },
    ],
  },
];

export const ideasFor = (ids = [], perCategory = 2) =>
  ids.flatMap((id) => inspiration.find((c) => c.id === id)?.photos.slice(0, perCategory) ?? []);
