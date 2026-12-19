const PRODUCT_CATEGORIES = [
  {
    name: "Keyboards",
    slug: "keyboards",
    description: "Mechanical, wireless, gaming, and office keyboards.",
    sortOrder: 1,
  },
  {
    name: "Mouse",
    slug: "mouse",
    description: "Wired, wireless, gaming, and ergonomic mice.",
    sortOrder: 2,
  },
  {
    name: "Headsets & Headphones",
    slug: "headsets-headphones",
    description: "Headsets, headphones, earphones, and related audio accessories.",
    sortOrder: 3,
  },
  {
    name: "Monitors",
    slug: "monitors",
    description: "Gaming and office displays and monitor accessories.",
    sortOrder: 4,
  },
  {
    name: "Laptop Stands & Cooling",
    slug: "laptop-stands-cooling",
    description: "Laptop stands, risers, and cooling products.",
    sortOrder: 5,
  },
  {
    name: "Mouse Pads & Desk Mats",
    slug: "mouse-pads-desk-mats",
    description: "Mouse pads and desk mats for work and gaming.",
    sortOrder: 6,
  },
  {
    name: "Webcams & Microphones",
    slug: "webcams-microphones",
    description: "Webcams, microphones, and related accessories.",
    sortOrder: 7,
  },
  {
    name: "Speakers & Audio",
    slug: "speakers-audio",
    description: "Desktop speakers and audio accessories.",
    sortOrder: 8,
  },
  {
    name: "Cables & Adapters",
    slug: "cables-adapters",
    description: "Display, USB, and power cables and adapters.",
    sortOrder: 9,
  },
  {
    name: "USB Hubs & Connectivity",
    slug: "usb-hubs-connectivity",
    description: "USB hubs, docking stations, card readers, and network adapters.",
    sortOrder: 10,
  },
  {
    name: "Storage & Memory",
    slug: "storage-memory",
    description: "SSDs, external storage, RAM, and memory accessories.",
    sortOrder: 11,
  },
  {
    name: "Laptop Accessories",
    slug: "laptop-accessories",
    description: "Laptop bags, sleeves, chargers, and other laptop accessories.",
    sortOrder: 12,
  },
];

const PRODUCT_CATEGORY_SLUGS = PRODUCT_CATEGORIES.map(({ slug }) => slug);

module.exports = { PRODUCT_CATEGORIES, PRODUCT_CATEGORY_SLUGS };
