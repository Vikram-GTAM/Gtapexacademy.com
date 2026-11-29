// The site's legal pages: privacy, terms, refunds, delivery, cookies, disclaimer and grievance redressal.
// Contact details come from utils/contactInfo so every page stays in step with the Contact page. Change
// LEGAL_UPDATED in utils/legalPages whenever a page here changes.
// shortcut: written for an Indian ed-tech business in plain English, not reviewed by a lawyer; have one check it before relying on it.
import { GraduationCap, MonitorPlay, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { ADDRESS, EMAIL, GRIEVANCE_OFFICER, GSTIN, HOURS, LEGAL_NAME, PHONE, PHONE_LINK } from "../../utils/contactInfo";
import { LEGAL_PAGES, LEGAL_UPDATED_LABEL } from "../../utils/legalPages";
import { openCookieSettings } from "../../utils/cookieConsent";

const Mail = () => <a href={`mailto:${EMAIL}`} className="break-all font-medium text-brand-600 hover:underline">{EMAIL}</a>;
const Phone = () => <a href={`tel:${PHONE_LINK}`} className="font-medium text-brand-600 hover:underline">{PHONE}</a>;
const To = ({ to, children }: { to: string; children: ReactNode }) => <Link to={to} className="font-medium text-brand-600 hover:underline">{children}</Link>;
const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-600 hover:underline">{children}</a>
);

function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="relative overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-70" />
      <article className="relative mx-auto max-w-3xl space-y-6 px-4 py-16 sm:px-6 lg:px-8">
        <header className="mb-10">
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">{title}</h1>
          <p className="mt-4 text-lg text-slate-500">{intro}</p>
          <p className="mt-2 text-sm text-slate-500">Last updated: {LEGAL_UPDATED_LABEL}</p>
        </header>
        {children}
        <LegalLinks />
      </article>
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="glass rounded-2xl p-6 sm:p-8">
      <h2 className="flex items-center gap-3 text-xl font-bold text-slate-900">
        {icon && <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-600">{icon}</span>}
        {title}
      </h2>
      <div className="mt-4 space-y-3 leading-relaxed text-slate-600 [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{children}</div>
    </section>
  );
}

function LegalLinks() {
  return (
    <nav aria-label="Legal pages" className="pt-4 text-sm text-slate-500">
      <p className="mb-2 font-semibold text-slate-700">Other legal pages</p>
      <ul className="flex flex-wrap gap-x-5 gap-y-2">{LEGAL_PAGES.map((p) => <li key={p.to}><To to={p.to}>{p.label}</To></li>)}</ul>
    </nav>
  );
}

const ContactBlock = () => (
  <p>Email <Mail />, call <Phone /> ({HOURS}), or write to GTapex Academy ({LEGAL_NAME}), {ADDRESS}.</p>
);

/** Who runs the website, as the e-commerce rules ask every page to make clear. */
const Operator = () => (
  <p>GTapex Academy is the training arm of <strong>{LEGAL_NAME}</strong>, {ADDRESS}{GSTIN ? <>, GSTIN {GSTIN}</> : null}.</p>
);

// ---------------------------------------------------------------- Privacy
export function PrivacyPolicy() {
  return (
    <LegalPage title="Privacy policy" intro="What personal information GTapex Academy collects, why, who it is shared with, and the choices you have.">
      <Section title="Who we are">
        <p>GTapex Academy ("we", "us") runs this website and teaches the courses on it. We are the training arm of {LEGAL_NAME}, {ADDRESS}. We decide how your personal data is used, so under India's Digital Personal Data Protection Act, 2023 (the "DPDP Act") and the Digital Personal Data Protection Rules, 2025 we are the "data fiduciary" for it.</p>
        <p>Questions about your data go to our <To to="/grievance-redressal">Grievance Officer</To> at <Mail />.</p>
      </Section>
      <Section title="What we collect">
        <ul>
          <li><strong>Your account:</strong> your name, email address and password. Your password is stored only in scrambled (hashed) form by our sign-in provider; nobody at GTapex Academy can see it.</li>
          <li><strong>Your learning:</strong> the courses you join, which lessons you finish, your quiz answers and scores, the work and files you submit for assignments, the marks and feedback you receive, and your certificates.</li>
          <li><strong>Your payments:</strong> which course you bought, the amount, online or classroom, and the order and payment reference numbers. You type your card, UPI or bank details into Razorpay's payment window, so they go to Razorpay and never reach us.</li>
          <li><strong>Your enquiries:</strong> what you send through the contact form, the demo booking form or our chat assistant Krish, such as your name, email, phone number, the course you are interested in and your message.</li>
          <li><strong>Your choices on this device:</strong> whether you accepted cookies and, if you did, light or dark mode. These stay in your browser; see the <To to="/cookie-policy">cookie policy</To>.</li>
          <li><strong>Technical data:</strong> the companies that host the website keep standard logs (such as IP address, browser and the pages requested) to keep it secure and working. We do not use analytics, advertising or tracking tools.</li>
        </ul>
      </Section>
      <Section title="Why we use it">
        <ul>
          <li>To create and run your account, give you access to the courses you are enrolled in, track your progress and issue certificates.</li>
          <li>To take payments, give refunds and keep the records that tax law requires.</li>
          <li>To answer your enquiries and arrange demos, including calling or messaging you about the course you asked about.</li>
          <li>To send emails you need, such as confirming your email address or resetting your password, and announcements about your courses inside your account.</li>
          <li>To keep the website secure, prevent fraud and misuse, and meet our legal obligations.</li>
        </ul>
        <p>We use your data because you gave it to us for these purposes, or because the law requires it. We do not sell your personal data and we do not use it for advertising.</p>
      </Section>
      <Section title="Who we share it with">
        <p>Only with the service providers that run parts of the website for us, and only what they need:</p>
        <ul>
          <li><strong>Supabase:</strong> our database, sign-in, file storage and account emails.</li>
          <li><strong>Vercel:</strong> hosting of the website.</li>
          <li><strong>Razorpay:</strong> payments. Their own privacy policy covers the payment details you give them.</li>
          <li><strong>Meta (WhatsApp):</strong> when you send an enquiry through Krish, your name, phone number or email, the course you asked about and your message reach our team as a WhatsApp message, so we can reply quickly.</li>
          <li><strong>YouTube and Vimeo:</strong> some lesson videos play from these services, which see your IP address when you watch.</li>
          <li><strong>Google:</strong> Google Fonts supplies the website's font, and the map on our Contact page comes from Google Maps. Google sees your IP address when they load.</li>
          <li><strong>Zoom, Google Meet or Microsoft Teams:</strong> when you join a live class through them.</li>
        </ul>
        <p>Some of these providers may store or process data on servers outside India. We also share data when the law requires it, for example with tax authorities or in response to a lawful request from the police or a court.</p>
      </Section>
      <Section title="How long we keep it">
        <ul>
          <li>Your account and learning records: while your account is open. If you ask us to delete your account, we delete them within 30 days.</li>
          <li>Payment records: for as long as Indian tax and accounting law requires, generally up to 8 years, even if your account is deleted.</li>
          <li>Enquiries: up to 2 years after our last conversation, unless you ask us to delete them sooner.</li>
          <li>Security logs of sign-ins and of access to personal data: one year, as the DPDP Rules, 2025 require, so misuse can be found and investigated.</li>
        </ul>
      </Section>
      <Section title="How we protect it">
        <p>The website only works over encrypted connections (HTTPS). Passwords are stored hashed. The database only lets each student see their own data, and only our administrators can see student records. Our staff and service providers may use your data only for the purposes above. No system is perfectly secure, but if a breach affecting your data happens we will tell you without delay, in plain language: what happened, what it may mean for you and what you can do. We also report it to the Data Protection Board of India as the law requires.</p>
      </Section>
      <Section title="Your rights">
        <ul>
          <li>Get a summary of the personal data we hold about you and who we have shared it with.</li>
          <li>Correct or update it. You can change your name in your profile at any time.</li>
          <li>Ask us to delete it, subject to the records the law makes us keep.</li>
          <li>Withdraw your consent. This may mean we can no longer give you access to your courses.</li>
          <li>Nominate someone to exercise these rights for you if you die or become unable to.</li>
          <li>Complain to our <To to="/grievance-redressal">Grievance Officer</To>, and if you are not satisfied, to the Data Protection Board of India.</li>
        </ul>
        <p>To use any of these rights, email <Mail /> from the address on your account. We may ask you to confirm who you are first. We reply within 30 days.</p>
      </Section>
      <Section title="Children">
        <p>Our courses are for people aged 18 and over. Under the DPDP Act anyone under 18 is a child, so if you are under 18 a parent or guardian must give consent for your registration and for how we use your data. They should contact us before you sign up; we will ask them to confirm their identity and that they are an adult before we create your account. We do not track children's behaviour or show them targeted advertising.</p>
      </Section>
      <Section title="Cookies">
        <p>We only store what the website needs to work, such as keeping you signed in. See our <To to="/cookie-policy">cookie policy</To>.</p>
      </Section>
      <Section title="Changes and contact">
        <p>If we change this policy we update the date at the top, and tell you in your account or by email if the change is significant.</p>
        <ContactBlock />
      </Section>
    </LegalPage>
  );
}

// ---------------------------------------------------------------- Terms
export function Terms() {
  return (
    <LegalPage title="Terms & conditions" intro="The agreement between you and GTapex Academy when you use this website or join a course.">
      <Section title="Agreeing to these terms">
        <p>By creating an account, buying a course or using this website you agree to these terms, our <To to="/privacy-policy">privacy policy</To> and our <To to="/refund-policy">refund terms</To>. If you do not agree, please do not use the website.</p>
        <p>You must be 18 or over, or have a parent or guardian's permission and agree to these terms with them.</p>
        <p>These terms are an electronic record under the Information Technology Act, 2000 and do not need a signature.</p>
      </Section>
      <Section title="Who we are">
        <Operator />
      </Section>
      <Section title="Your account">
        <ul>
          <li>Give your real name and an email address you can access; you must confirm it before you can sign in.</li>
          <li>Keep your password secret. You are responsible for what happens in your account.</li>
          <li>An account is for one person. Do not share it or your course access with anyone else.</li>
          <li>Tell us straight away at <Mail /> if you think someone else has used your account.</li>
        </ul>
      </Section>
      <Section title="Courses">
        <ul>
          <li><strong>Online courses:</strong> after payment you get access to the recorded lessons, resources, quizzes, assignments and live classes of that course for as long as we offer it, unless the course page says otherwise.</li>
          <li><strong>Classroom (offline) courses and programmes:</strong> are taught at our Hyderabad centre. We tell you the batch and timings before you start. We may move a class to another time if we have to, and will tell you in advance.</li>
          <li>We keep improving our courses, so lessons, trainers, tools and schedules may change.</li>
          <li>Live classes may be held on Zoom, Google Meet or Microsoft Teams, whose own terms also apply when you use them.</li>
        </ul>
      </Section>
      <Section title="Prices and payment">
        <ul>
          <li>Prices are shown in Indian rupees on each course page, and are the amount you pay at checkout.</li>
          <li>Payments are handled by Razorpay. Your access starts once Razorpay confirms the payment.</li>
          <li>If money leaves your account but the payment fails, your bank or Razorpay normally returns it automatically within the time the Reserve Bank of India sets. If it has not come back after 7 working days, contact us with the payment reference.</li>
          <li>Refunds follow our <To to="/refund-policy">refund terms</To>, and access to a refunded course ends when the refund is made.</li>
        </ul>
      </Section>
      <Section title="Placement assistance">
        <p>Our placement support, including the 100% Placement Programme, means resume and portfolio reviews, interview preparation and introductions to hiring companies. Whether you get a job, and the salary offered, depends on employers and on your own skills, attendance and effort, so we cannot promise you a job or a particular salary.</p>
      </Section>
      <Section title="Certificates">
        <p>When you complete every lesson of a course you can download a certificate of completion. It shows that you completed a GTapex Academy course; it is not a degree or a government-recognised qualification. We may cancel a certificate obtained by cheating.</p>
      </Section>
      <Section title="Our content">
        <p>All course videos, materials, quizzes, designs and the GTapex name and logo belong to GTapex Academy or the people who licensed them to us. You may use them for your own learning only. You may not record, download (except files we offer for download), copy, share, sell or publish them.</p>
      </Section>
      <Section title="What you submit">
        <p>Your assignments and other work stay yours. You allow us to store them, show them to our trainers and use them to grade you and give feedback. Do not upload anything you do not have the right to share, or anything illegal, offensive or harmful.</p>
      </Section>
      <Section title="Fair use of the website">
        <ul>
          <li>Do not cheat in quizzes or assignments, or submit someone else's work as your own.</li>
          <li>Do not harass trainers or other students.</li>
          <li>Do not try to get into other people's accounts or data, break the website's security, or overload it.</li>
          <li>Do not upload viruses or other harmful files.</li>
        </ul>
        <p>If you break these terms we may suspend or close your account. If that happens because of a serious breach, the fee is not refunded.</p>
      </Section>
      <Section title="Availability and liability">
        <p>We work to keep the website available, but it may sometimes be down for maintenance or for reasons outside our control. Courses and the website are provided as described on the site; we do not promise particular results from them.</p>
        <p>As far as the law allows, our total responsibility to you for any claim about a course is limited to the fee you paid for that course, and we are not responsible for indirect losses such as lost income or opportunities. Nothing in these terms takes away rights you have under the Consumer Protection Act, 2019 or other laws that cannot be excluded.</p>
      </Section>
      <Section title="Law and disputes">
        <p>These terms are governed by the laws of India. Please contact us first so we can try to sort out any problem; our <To to="/grievance-redressal">grievance redressal</To> page explains how. Otherwise, the courts in Hyderabad, Telangana will decide disputes.</p>
      </Section>
      <Section title="Changes and contact">
        <p>We may update these terms. The version on this page applies from the date at the top; if a change matters to courses you have already bought, we will tell you.</p>
        <ContactBlock />
      </Section>
    </LegalPage>
  );
}

// ---------------------------------------------------------------- Refunds
export function RefundPolicy() {
  return (
    <LegalPage title="Refund terms" intro="When you can get your money back, and how to ask for it.">
      <Section title="Online courses" icon={<MonitorPlay className="h-6 w-6" />}>
        <p>You can get a full refund if both of these are true:</p>
        <ul>
          <li>You ask within 7 days of paying.</li>
          <li>You have completed less than 25% of the course's lessons.</li>
        </ul>
      </Section>
      <Section title="Offline courses and programmes" icon={<GraduationCap className="h-6 w-6" />}>
        <p>These terms cover all classroom courses, including the 100% Placement Programme and the Entrepreneurship Programme. Your refund depends on when you ask:</p>
        <ul>
          <li>Before your first class: full refund.</li>
          <li>Within 7 days of your first class: 50% of the fee you paid.</li>
          <li>After that: no refund.</li>
          <li>100% Placement Programme: not being placed in a job is not a reason for a refund.</li>
        </ul>
      </Section>
      <Section title="Always refunded in full" icon={<ShieldCheck className="h-6 w-6" />}>
        <p>You get all your money back, at any time, if:</p>
        <ul>
          <li>You were charged twice for the same course.</li>
          <li>You paid but never received access to the course.</li>
          <li>GTapex Academy cancels your course before it starts.</li>
        </ul>
      </Section>
      <Section title="How to ask for a refund">
        <p>Email <Mail /> or call <Phone /> with your name, your course and your payment reference.</p>
        <p>We reply within 3 working days. Once approved, the refund goes back to your original payment method within 7 to 10 working days; your bank may take a few more days to show it. Access to the course ends when the refund is made.</p>
        <p>A payment that failed but still left your account is not a refund: your bank or Razorpay normally returns it automatically. See our <To to="/terms">terms & conditions</To>.</p>
        <p>Not happy with a refund decision? See <To to="/grievance-redressal">grievance redressal</To>.</p>
      </Section>
    </LegalPage>
  );
}

// ---------------------------------------------------------------- Delivery
export function DeliveryPolicy() {
  return (
    <LegalPage title="Delivery policy" intro="How and when you receive what you buy from GTapex Academy. Nothing is shipped: everything is delivered online or in class.">
      <Section title="Online courses">
        <ul>
          <li>Delivered digitally. As soon as your payment is confirmed, the course appears in <strong>My courses</strong> in your account and you can start straight away. You also get a notification in your account.</li>
          <li>If the course does not appear within 2 hours of paying, email <Mail /> or call <Phone /> with your payment reference and we will sort it out within 1 working day.</li>
        </ul>
      </Section>
      <Section title="Classroom (offline) courses and programmes">
        <ul>
          <li>Your seat is confirmed as soon as your payment is confirmed.</li>
          <li>We contact you within 2 working days with your batch, start date and timings.</li>
          <li>Classes take place at {ADDRESS}.</li>
        </ul>
      </Section>
      <Section title="Certificates and materials">
        <p>Certificates are digital PDF files you download from <strong>Certificates</strong> in your account once you complete a course. Course materials are available inside your account. We do not send anything by post or courier, so there are no shipping charges.</p>
      </Section>
      <Section title="Problems">
        <p>If you were charged but did not get access, you are entitled to a full refund under our <To to="/refund-policy">refund terms</To>.</p>
        <ContactBlock />
      </Section>
    </LegalPage>
  );
}

// ---------------------------------------------------------------- Cookies
export function CookiePolicy() {
  return (
    <LegalPage title="Cookie policy" intro="What this website stores in your browser, and why. In short: only what it needs to work, and no tracking.">
      <Section title="What cookies are">
        <p>Cookies, and the similar "local storage" this website uses, are small pieces of information a website saves in your browser so it can remember things between pages and visits.</p>
      </Section>
      <Section title="Essential: always on">
        <p>The website cannot work without these, so they are stored whether you accept or decline:</p>
        <ul>
          <li><strong>Your sign-in:</strong> keeps you logged in as you move around the site and when you come back. Kept until you log out.</li>
          <li><strong>Your cookie choice:</strong> remembers whether you accepted or declined, so we do not ask again on every page.</li>
          <li><strong>Chat bubble and error recovery:</strong> remember, for the current tab only, that Krish's greeting has been shown and whether the page has just been reloaded after an error. Deleted when you close the tab.</li>
        </ul>
      </Section>
      <Section title="Preferences: only if you accept">
        <ul>
          <li><strong>Light or dark mode:</strong> if you accept, we remember your choice on later visits. If you decline, it lasts only until you close your browser.</li>
        </ul>
        <p>We do <strong>not</strong> use analytics, advertising or social media tracking cookies, and we do not build profiles of you, whatever you choose.</p>
        <p><button type="button" onClick={openCookieSettings} className="font-medium text-brand-600 hover:underline">Change your cookie choice</button></p>
      </Section>
      <Section title="Cookies from other services">
        <ul>
          <li><strong>Razorpay</strong> sets its own cookies in the payment window, to process your payment and prevent fraud. See <Out href="https://razorpay.com/privacy/">Razorpay's privacy policy</Out>.</li>
          <li><strong>YouTube and Vimeo</strong> may set cookies when you play a lesson video hosted with them. We use YouTube's privacy-enhanced mode, which avoids cookies until you press play.</li>
          <li><strong>Google Fonts</strong> supplies the website's font. It does not set cookies, but Google sees your IP address when the font loads.</li>
          <li><strong>Google Maps</strong> shows our office on the Contact page and may set Google's own cookies there. See <Out href="https://policies.google.com/privacy">Google's privacy policy</Out>, or use <strong>Open in Maps</strong> instead.</li>
        </ul>
      </Section>
      <Section title="Your choices">
        <p>You can change your choice at any time with <strong>Cookie settings</strong> at the bottom of every page. You can also delete or block cookies and site data in your browser's settings. If you block this website's storage you will not be able to stay signed in, so the student area will not work.</p>
      </Section>
      <Section title="Contact">
        <p>Questions about cookies or your data? See our <To to="/privacy-policy">privacy policy</To> or get in touch.</p>
        <ContactBlock />
      </Section>
    </LegalPage>
  );
}

// ---------------------------------------------------------------- Disclaimer
export function Disclaimer() {
  return (
    <LegalPage title="Disclaimer" intro="What our courses, placement support and website content can and cannot promise.">
      <Section title="Education, not guaranteed results">
        <p>Our courses teach marketing, design, video and business skills. What you achieve with them, whether in a job, for clients or for your own business, depends on your own effort and on factors outside our control. Examples of results, earnings, campaigns or student success on this website are not a promise that you will get the same results.</p>
      </Section>
      <Section title="Placement assistance">
        <p>Placement support, including the 100% Placement Programme, means we help you prepare for and find job opportunities. It does not guarantee a job, a particular employer or a particular salary. Hiring decisions are made by employers.</p>
      </Section>
      <Section title="Accuracy of content">
        <p>Digital marketing platforms, tools and rules change quickly. We keep our content up to date, but some information may be out of date by the time you read it. Course content is general education, not professional, legal, financial or tax advice for your situation.</p>
      </Section>
      <Section title="Other companies' names and links">
        <p>Names such as Google, Meta, Instagram, YouTube, LinkedIn and Adobe belong to their owners. We mention them because we teach how to use their tools; GTapex Academy is not part of, endorsed by or sponsored by them. Links to other websites are for your convenience; we are not responsible for their content or how they handle your data.</p>
      </Section>
      <Section title="Certificates">
        <p>GTapex Academy certificates show that you completed one of our courses. They are not university degrees or government-recognised qualifications.</p>
      </Section>
      <Section title="Krish, our chat assistant">
        <p>Krish answers common questions automatically, using the course information on this website. Its answers are a quick guide only: the course pages, fees at checkout and these policies are what count, and our team can confirm anything you are unsure about.</p>
      </Section>
      <Section title="Questions">
        <p>Read our <To to="/terms">terms & conditions</To> for the full agreement, or get in touch.</p>
        <ContactBlock />
      </Section>
    </LegalPage>
  );
}

// ---------------------------------------------------------------- Grievance
export function Grievance() {
  return (
    <LegalPage title="Grievance redressal" intro="How to raise a complaint about a course, a payment, your account or your personal data, and how quickly we respond.">
      <Section title="Grievance Officer">
        <p>Complaints, including questions about your personal data, are handled by our Grievance Officer:</p>
        <ul>
          {GRIEVANCE_OFFICER.name && <li>Name: {GRIEVANCE_OFFICER.name}, {GRIEVANCE_OFFICER.designation}</li>}
          <li>Email: <Mail /></li>
          <li>Phone: <Phone /> ({HOURS})</li>
          <li>Address: GTapex Academy ({LEGAL_NAME}), {ADDRESS}</li>
        </ul>
      </Section>
      <Section title="How to complain">
        <p>Email or write to the Grievance Officer with:</p>
        <ul>
          <li>your name, and the email address of your account if you have one;</li>
          <li>the course, payment or page your complaint is about, with any payment reference;</li>
          <li>what went wrong and what you would like us to do.</li>
        </ul>
      </Section>
      <Section title="What happens next">
        <ul>
          <li>We acknowledge your complaint within 48 hours and give you a complaint reference number, so you can follow its progress.</li>
          <li>We resolve it within one month of receiving it, and tell you what we decided and why.</li>
          <li>Requests about your personal data are answered within 30 days.</li>
        </ul>
      </Section>
      <Section title="If you are not satisfied">
        <ul>
          <li>Consumer complaints: the National Consumer Helpline on <a href="tel:1915" className="font-medium text-brand-600 hover:underline">1915</a> or <Out href="https://consumerhelpline.gov.in">consumerhelpline.gov.in</Out>, or the consumer commission under the Consumer Protection Act, 2019.</li>
          <li>Personal data complaints: the Data Protection Board of India, once you have contacted us first.</li>
        </ul>
        <p>See also our <To to="/refund-policy">refund terms</To> and <To to="/privacy-policy">privacy policy</To>.</p>
      </Section>
    </LegalPage>
  );
}
