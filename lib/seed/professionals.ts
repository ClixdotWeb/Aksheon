// The house's stylists and makeup artists, as the client gave them. Real profiles move to the CMS
// (CLAUDE.md §6.3); fees, cities served and calendars are added as the house confirms them.
import type { Professional } from "@/lib/types";

export const professionals: Professional[] = [
  {
    id: "pro_pranati_jena",
    slug: "pranati-jena",
    type: "stylist",
    name: "Pranati Jena",
    photo: { src: "/assets/stylists/pranati-jena.jpg", alt: "Pranati Jena, makeup artist and hairstylist, with long dark wavy hair, in a magenta block-printed kurta and a green dupatta" },
    intro:
      "My name is Pranati Jena, and I am from Bhubaneswar, Odisha. I am a professional makeup artist and hairstylist with 10 years of overall experience, including 4 years of valuable experience working in the Bollywood film industry. I have experience in film shoots, celebrity styling, professional makeup and creative hairstyling.",
    specialisations: ["Makeup", "Hairstyling"],
    experienceYears: 10,
    portfolio: [],
    cities: ["Bhubaneswar"],
    serviceLocations: [],
    startingFee: null,
    reviews: [],
    basedIn: "Bhubaneswar, Odisha",
    languages: ["Hindi", "English", "Odia"],
    highlights: ["4 years in the Bollywood film industry", "Film shoots", "Celebrity styling", "Professional makeup", "Creative hairstyling"],
  },
  {
    id: "pro_mansi_kushwah",
    slug: "mansi-kushwah",
    type: "stylist",
    name: "Mansi Kushwah",
    photo: { src: "/assets/stylists/mansi-kushwah.png", alt: "Mansi Kushwah, fashion stylist, with long dark wavy hair and gold hoop earrings, in a black blazer over a black top" },
    intro:
      "Mansi Kushwah is an experienced fashion stylist with 3 years of overall experience in the fashion industry, specialising in styling and fashion coordination.",
    specialisations: ["Styling", "Fashion coordination"],
    experienceYears: 3,
    portfolio: [],
    cities: [],
    serviceLocations: [],
    startingFee: null,
    reviews: [],
    languages: ["Hindi", "English"],
    highlights: ["Fashion styling", "Fashion coordination"],
  },
  {
    id: "pro_varuna_rajput",
    slug: "varuna-rajput",
    type: "stylist",
    name: "Varuna Rajput",
    photo: { src: "/assets/stylists/varuna-rajput.jpg", alt: "Varuna Rajput, stylist and visual merchandiser, with long dark hair, in a white linen shirt" },
    intro:
      "My name is Varuna Rajput. I am a Visual Merchandiser with an educational background in Fashion Designing. I have a strong interest in fashion, styling, and visual presentation. My skills include creating creative store layouts, developing display concepts, coordinating merchandise, and ensuring effective visual presentations. I enjoy combining creativity with design principles to create attractive and customer-focused retail experiences. I am passionate about exploring new trends and continuously developing my skills in the fashion and retail industry.",
    specialisations: ["Styling", "Visual merchandising"],
    experienceYears: 2,
    experience: "2 years 9 months",
    portfolio: [],
    cities: [],
    serviceLocations: [],
    startingFee: null,
    reviews: [],
    languages: ["Hindi", "English"],
    highlights: ["Visual merchandising", "Designing", "Styling", "Layout", "Display planning", "Vendor management"],
  },
];
