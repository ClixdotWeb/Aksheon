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
];
