import { AccountHeader } from "@/components/house/account/AccountHeader";
import { Appointments } from "@/components/house/account/Appointments";

export const metadata = { title: "Your Appointments", robots: { index: false, follow: true } };

// Consultations, stylist and makeup bookings (CLAUDE.md §7). World: house.
export default function AppointmentsPage() {
  return (
    <section className="px-5 pb-24 pt-14 md:px-10 md:pb-32 md:pt-20">
      <AccountHeader title="Your Appointments" intro="Your consultations, stylists and makeup artists: upcoming first, each with its quotation, its call and its follow-up." />
      <div className="mt-14 md:mt-16">
        <Appointments />
      </div>
    </section>
  );
}
