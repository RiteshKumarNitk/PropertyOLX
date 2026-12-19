// Help, policy and company pages shared by the website and the mobile app (GET /api/v1/info/:key).
// An administrator can replace a page's text from Admin → Settings; that text then wins.
// Have the privacy policy and terms reviewed by a legal adviser before a public launch.

export type InfoSection = { heading: string; body: string[] };
export type InfoPage = { title: string; summary: string; updated: string; sections: InfoSection[] };

const updated = "2026-12-19";

export const infoPages = {
  about: {
    title: "About Nivara",
    summary: "Nivara is a property marketplace for Jaipur: homes, rentals, plots and commercial space.",
    updated,
    sections: [
      { heading: "What you can do", body: [
        "Search by city, locality, budget and property type, compare up to three listings side by side and save a shortlist.",
        "Send an enquiry to the advertiser or, when signed in, view their contact details.",
        "Owners, brokers and builders can post a property free. Every listing is reviewed before it is published.",
      ] },
      { heading: "Demo listings", body: [
        "Listings marked “Demo” are fictional examples that show how Nivara works. They are not available to buy or rent.",
      ] },
    ],
  },
  contact: {
    title: "Help and support",
    summary: "Answers to common questions, and how to reach the Nivara team.",
    updated,
    sections: [
      { heading: "Searching and saving", body: [
        "Use the search box on the home page to pick a locality, project or landmark, then narrow the results with filters for budget, bedrooms, property type and more.",
        "Tap the heart on a listing to save it, or Compare to add it to a side-by-side comparison of up to three properties.",
      ] },
      { heading: "Contacting an advertiser", body: [
        "Open the listing and use Send enquiry. The advertiser receives your name, phone number and message and can reply directly.",
        "Signed-in users can also view the advertiser’s phone number. Each request is recorded to protect advertisers from misuse.",
      ] },
      { heading: "Posting a property", body: [
        "Posting is free. Choose Post property, complete the steps and add clear photos. You can save a draft and finish it later.",
        "Our team reviews each listing, usually within one working day. If a change is needed you will see the reason in My properties and can resubmit.",
        "Mark a listing as sold or rented when it is no longer available so buyers stop contacting you.",
      ] },
      { heading: "Your account", body: [
        "Forgot your password? Use Forgot password on the sign-in page and we will email you a link to set a new one.",
        "You can change your name, phone number and advertiser type in Settings, and delete your account there at any time.",
      ] },
      { heading: "Report a problem", body: [
        "Use Report on any listing that looks wrong, misleading or fraudulent. Our team reviews every report.",
        "Never pay a token amount or deposit before you have visited the property and verified the documents.",
      ] },
    ],
  },
  privacy: {
    title: "Privacy policy",
    summary: "What information Nivara collects, why, who receives it and the choices you have.",
    updated,
    sections: [
      { heading: "Information we collect", body: [
        "Account details: your name, email address and, if you add them, your phone number and advertiser type (owner, broker or builder). If you sign in with Google we receive your name, email address and profile picture from Google.",
        "Listings you post, including the address, price, description and photos.",
        "Enquiries you send (name, phone number, optional email and message), properties you save or report, and a record of each time you view an advertiser’s contact details.",
        "Technical information needed to keep the service secure: your IP address for rate limiting and abuse prevention, sign-in session tokens and, in the app, a device token if you allow notifications.",
      ] },
      { heading: "How we use it", body: [
        "To run your account and sign you in, show and manage your listings, deliver enquiries to advertisers, send you notifications about your listings and enquiries, review listings, and prevent fraud and abuse.",
        "We do not sell your personal information and we do not use it for third-party advertising.",
      ] },
      { heading: "Who receives it", body: [
        "Advertisers receive the details you include in an enquiry. A listing’s exact street address is never shown publicly.",
        "Service providers that host and operate Nivara for us: cloud hosting and database storage, image storage for listing photos, email delivery for password resets, Google for Google sign-in and Firebase for app notifications. They process data only to provide these services.",
        "Authorities, when the law requires it.",
      ] },
      { heading: "Retention and deletion", body: [
        "We keep your information while your account is open. You can delete your account in Settings at any time. Deleting it removes your profile, listings, saved properties and contact history, and anonymises enquiries you sent so advertisers no longer see your details.",
        "Records that we must keep by law, or to resolve a dispute or report, may be kept for longer.",
      ] },
      { heading: "Your rights", body: [
        "Under India’s Digital Personal Data Protection Act, 2023 you can ask to access, correct or erase your personal data, withdraw consent and nominate someone to exercise these rights for you. Most changes can be made directly in Settings.",
        "For any other request or a grievance, contact us using the details on the Help and support page. We aim to respond within 30 days.",
      ] },
      { heading: "Security", body: [
        "Passwords are stored only in hashed form, all traffic uses HTTPS, and access to administrative tools is restricted to authorised staff.",
      ] },
      { heading: "Changes", body: [
        "We will update this page when our practices change and show the date of the latest version at the top.",
      ] },
    ],
  },
  terms: {
    title: "Terms and conditions",
    summary: "The rules for using Nivara as a visitor, buyer, tenant or advertiser.",
    updated,
    sections: [
      { heading: "Using Nivara", body: [
        "You must be at least 18 years old to create an account. Keep your sign-in details private; you are responsible for activity on your account.",
        "Nivara is a listing platform. We are not a party to any sale, purchase or rental agreement and do not act as your broker or agent.",
      ] },
      { heading: "Listings", body: [
        "Advertisers must have the right to advertise the property and must keep price, availability and details accurate. Where RERA registration is required, include it.",
        "Listings are reviewed before publication. We may decline, edit for formatting, suspend or remove any listing that is inaccurate, duplicated, misleading or against these terms.",
        "Listings marked “Demo” are fictional examples and are not offers.",
      ] },
      { heading: "Not allowed", body: [
        "Fake, duplicate or misleading listings; content you do not have the right to use, including other people’s photos; spam or bulk messaging; collecting other users’ contact details; and any attempt to disrupt or gain unauthorised access to the service.",
      ] },
      { heading: "Your responsibility", body: [
        "Visit the property and verify ownership, approvals and documents yourself before paying any money or signing an agreement.",
        "Information on Nivara is provided by advertisers. We do not guarantee its accuracy and are not liable for losses arising from transactions between users, to the extent the law allows.",
      ] },
      { heading: "Suspension", body: [
        "We may suspend or close accounts that break these terms or put other users at risk.",
      ] },
      { heading: "Changes and law", body: [
        "We may update these terms; continuing to use Nivara after an update means you accept it. These terms are governed by the laws of India.",
      ] },
    ],
  },
} satisfies Record<string, InfoPage>;

export type InfoKey = keyof typeof infoPages;
/** The app calls the help page "support"; the website calls it "contact". */
export const infoKey = (key: string): InfoKey | null =>
  key === "support" ? "contact" : Object.hasOwn(infoPages, key) ? (key as InfoKey) : null;

/** The page with any administrator override from Admin → Settings applied. */
export function infoPage(key: InfoKey, settings: Record<string, string>): InfoPage {
  const page = infoPages[key];
  const custom = settings[key]?.trim();
  return custom ? { ...page, sections: [{ heading: page.title, body: custom.split(/\n{2,}/) }] } : page;
}
