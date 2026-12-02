import React, { useEffect } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  FileText,
  ReceiptText,
  Mail,
  MapPin,
  Clock,
  Lock,
  KeyRound,
  CreditCard,
  Trash2,
} from 'lucide-react';
import {
  PUBLIC_LEGAL_ROUTES,
  PublicLegalPath,
  navigateToPath,
} from '../utils/publicRoutes';

interface LegalCompliancePagesProps {
  path: PublicLegalPath;
  isAuthenticated: boolean;
  onNavigateBack?: () => void;
}

const SUPPORT_EMAIL = 'ceosarath7@gmail.com';
const OPERATING_LOCATION = 'Visakhapatnam, Andhra Pradesh, India';
const RESPONSE_TIME = '24–48 business hours';
const LAST_UPDATED = 'November 2026';

const PAGE_TITLES: Record<PublicLegalPath, string> = {
  '/privacy-policy': 'Privacy Policy — EDOC Learning Platform',
  '/terms': 'Terms & Conditions — EDOC Learning Platform',
  '/refund-policy': 'Cancellation & Refund Policy — EDOC Learning Platform',
  '/contact': 'Contact Us — EDOC Learning Platform',
};

const LegalBrandBadge: React.FC = () => (
  <div className="inline-flex flex-col items-center justify-center rounded-lg bg-[#12121e] border border-white/[0.08] px-3 py-1.5 select-none shrink-0">
    <span className="font-display font-extrabold text-[15px] leading-none tracking-[0.05em] bg-gradient-to-r from-[#a78bfa] via-[#93c5fd] to-[#5eead4] bg-clip-text text-transparent whitespace-nowrap">
      EDOC
    </span>
    <span className="font-sans font-medium text-[7.5px] mt-0.5 tracking-[0.2em] text-zinc-400 leading-none whitespace-nowrap">
      Learning
    </span>
  </div>
);

export const LegalCompliancePages: React.FC<LegalCompliancePagesProps> = ({
  path,
  isAuthenticated,
  onNavigateBack,
}) => {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = PAGE_TITLES[path];
    return () => {
      document.title = prevTitle;
    };
  }, [path]);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    target: string
  ) => {
    if (
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }
    e.preventDefault();
    navigateToPath(target);
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#060911] text-slate-100 flex flex-col">
      {/* Clean Public Header */}
      <header className="sticky top-0 z-20 w-full border-b border-slate-800/80 bg-[#070b14]/90 backdrop-blur-md">
        <div className="max-w-[1040px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (onNavigateBack) {
                  onNavigateBack();
                } else {
                  navigateToPath('/');
                }
              }}
              aria-label="Go back to previous page"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-violet-500/15 backdrop-blur-md border border-white/[0.1] hover:border-violet-400/40 text-xs font-medium text-slate-200 hover:text-white transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
              <span>Back</span>
            </button>

            <span
              className="hidden sm:block h-4 w-px bg-white/[0.1]"
              aria-hidden="true"
            />

            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              aria-label="Return to EDOC Learning Platform"
              className="inline-flex items-center gap-3 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 rounded-lg"
            >
              <LegalBrandBadge />
            </a>
          </div>

          <nav
            aria-label="Legal and Compliance Pages"
            className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-400"
          >
            {PUBLIC_LEGAL_ROUTES.map((item) => {
              const active = item.path === path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
                    active
                      ? 'text-white border-b border-cyan-400'
                      : 'hover:text-slate-100'
                  }`}
                >
                  {item.shortLabel}
                </a>
              );
            })}
          </nav>

          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0d1424] hover:bg-slate-800/80 border border-slate-700/80 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
            <span>{isAuthenticated ? 'Back to Workspace' : 'Sign In to EDOC'}</span>
          </a>
        </div>
      </header>

      {/* Main Document Container */}
      <main className="flex-1 w-full max-w-[900px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
        {path === '/privacy-policy' && <PrivacyPolicyContent />}
        {path === '/terms' && <TermsConditionsContent />}
        {path === '/refund-policy' && <RefundPolicyContent />}
        {path === '/contact' && <ContactUsContent />}
      </main>

      {/* Minimal Public Footer */}
      <footer className="mt-auto border-t border-slate-800/80 bg-[#050810] px-5 sm:px-8 py-5">
        <div className="max-w-[1040px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="font-mono text-[11px] text-slate-500">
            © 2026 EDOC Learning Platform · Visakhapatnam, India
          </div>
          <nav
            aria-label="Footer Legal Links"
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs"
          >
            {PUBLIC_LEGAL_ROUTES.map((item) => {
              const active = item.path === path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`transition-colors whitespace-nowrap ${
                    active
                      ? 'text-cyan-300 font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.shortLabel}
                </a>
              );
            })}
          </nav>
        </div>
      </footer>
    </div>
  );
};

const PrivacyPolicyContent: React.FC = () => (
  <article className="space-y-8">
    <header className="space-y-3 border-b border-slate-800/80 pb-6">
      <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
        <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Legal &amp; Data Protection</span>
        <span className="text-slate-600" aria-hidden="true">
          ·
        </span>
        <span className="text-slate-400">Updated {LAST_UPDATED}</span>
      </div>
      <h1 className="font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
        Privacy Policy
      </h1>
      <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed max-w-2xl">
        This Privacy Policy explains how EDOC Learning Platform (&ldquo;EDOC&rdquo;,
        &ldquo;we&rdquo;, &ldquo;our&rdquo;) collects, uses, stores, and protects
        your personal information when you use our interactive developer
        learning platform and coding sandbox.
      </p>
    </header>

    <div className="space-y-7 text-sm sm:text-[15px] text-slate-300 leading-relaxed">
      <section className="space-y-3">
        <h2 className="font-display font-semibold text-lg sm:text-xl text-white">
          1. Information We Collect
        </h2>
        <p>
          We collect only the minimum information required to authenticate your
          account, sync your learning progress, and support optional paid
          learning passes:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-slate-300">
          <li>
            <strong className="text-slate-100">
              Authentication &amp; Google Sign-In Data (via Supabase Auth):
            </strong>{' '}
            When you create an account or sign in using email/password or Google
            Sign-In, we receive your{' '}
            <strong className="text-slate-100">
              full name, email address, and profile picture
            </strong>
            . This data is used solely for authenticating your session,
            displaying your profile inside the workspace, and syncing your
            learning progress and saved code across devices.
          </li>
          <li>
            <strong className="text-slate-100">
              User-Saved Code Snippets:
            </strong>{' '}
            When you explicitly save code in the coding terminal, we store the
            snippet title, programming language, source code, and timestamps
            linked to your account so you can revisit and edit your work.
          </li>
          <li>
            <strong className="text-slate-100">
              Subscription &amp; Learning Pass Order References:
            </strong>{' '}
            If you purchase a prepaid learning pass in the future, we store
            non-sensitive order metadata such as the order reference ID, pass
            tier, activation/expiry dates, and payment status to provision
            access and assist with billing inquiries.
          </li>
        </ul>
      </section>

      <section className="rounded-xl bg-[#0b101d] border border-slate-800/90 p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-white font-display font-semibold text-base sm:text-lg">
          <Lock className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
          <h2>2. Google User Data Usage &amp; Zero-Selling Commitment</h2>
        </div>
        <p className="text-slate-300">
          Google user data obtained through Google OAuth (your name, email
          address, and profile picture) is stored securely within our Supabase
          authentication and database infrastructure with encrypted connections.
        </p>
        <ul className="list-disc pl-5 space-y-2 text-slate-300">
          <li>
            We <strong className="text-slate-100">never sell, rent, or trade</strong>{' '}
            your Google user data or personal details to third-party
            advertisers, marketing networks, or data brokers.
          </li>
          <li>
            Google user data is strictly limited to authenticating your EDOC
            account and syncing your personal progress and saved codes, in
            alignment with Google API Services User Data Policy (Limited Use).
          </li>
        </ul>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[#0b101d] border border-slate-800/90 p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-white font-display font-semibold text-base">
            <KeyRound
              className="w-4 h-4 text-cyan-400 shrink-0"
              aria-hidden="true"
            />
            <h2>3. BYOK Gemini API Keys</h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            EDOC supports a Bring-Your-Own-Key (BYOK) model for optional AI
            Tutor and debugging tools. Your Gemini API key remains entirely
            user-controlled—it is stored locally in your browser&apos;s storage,
            can be cleared or replaced by you at any time, and is never sold or
            shared with third parties.
          </p>
        </div>

        <div className="rounded-xl bg-[#0b101d] border border-slate-800/90 p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-white font-display font-semibold text-base">
            <CreditCard
              className="w-4 h-4 text-cyan-400 shrink-0"
              aria-hidden="true"
            />
            <h2>4. Payment &amp; Financial Security</h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            All credit/debit card numbers, UPI details, and bank credentials are
            handled exclusively by our authorized third-party payment gateway
            during checkout. EDOC servers{' '}
            <strong className="text-slate-100">never</strong> collect, inspect,
            or store your payment card or bank details.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2.5">
          <Trash2
            className="w-4 h-4 text-cyan-400 shrink-0"
            aria-hidden="true"
          />
          <h2 className="font-display font-semibold text-lg sm:text-xl text-white">
            5. Account &amp; Data Deletion Requests
          </h2>
        </div>
        <p>
          You have the right to request deletion of your EDOC account, profile
          details, Google Sign-In metadata, and saved code snippets at any time.
          To initiate a deletion request, email us from your registered address
          at{' '}
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=EDOC%20Account%20and%20Data%20Deletion%20Request`}
            className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2 font-medium"
          >
            {SUPPORT_EMAIL}
          </a>
          . We verify and process deletion requests within 24–48 business hours
          and permanently erase associated user records, except where minimal
          billing receipts must be retained for statutory accounting compliance.
        </p>
      </section>

      <section className="space-y-2 border-t border-slate-800/80 pt-6">
        <h2 className="font-display font-semibold text-base text-white">
          6. Contact for Privacy Questions
        </h2>
        <p className="text-slate-400 text-sm">
          If you have questions about this Privacy Policy or how your data is
          handled, contact EDOC Support at{' '}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2"
          >
            {SUPPORT_EMAIL}
          </a>{' '}
          ({OPERATING_LOCATION}).
        </p>
      </section>
    </div>
  </article>
);

const TermsConditionsContent: React.FC = () => (
  <article className="space-y-8">
    <header className="space-y-3 border-b border-slate-800/80 pb-6">
      <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
        <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Platform Agreement</span>
        <span className="text-slate-600" aria-hidden="true">
          ·
        </span>
        <span className="text-slate-400">Updated {LAST_UPDATED}</span>
      </div>
      <h1 className="font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
        Terms &amp; Conditions
      </h1>
      <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed max-w-2xl">
        By accessing or using EDOC Learning Platform, you agree to these Terms
        &amp; Conditions governing your use of our curricula, interactive coding
        terminal, quizzes, and optional prepaid learning passes.
      </p>
    </header>

    <div className="space-y-7 text-sm sm:text-[15px] text-slate-300 leading-relaxed">
      <section className="space-y-2.5">
        <h2 className="font-display font-semibold text-lg sm:text-xl text-white">
          1. Platform Usage &amp; Account Responsibility
        </h2>
        <p>
          EDOC provides structured computer science curricula (C, C++, Java,
          Python, HTML5, CSS3, JavaScript, and SQL), DSA problem sets, quizzes,
          and an integrated coding sandbox for educational and personal skill
          development. You agree to provide accurate registration information,
          keep your login credentials secure, and remain responsible for all
          activity performed under your account.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="font-display font-semibold text-lg sm:text-xl text-white">
          2. Acceptable Use of the Coding Terminal
        </h2>
        <p>
          Our browser-based and cloud-proxied coding terminal is strictly for
          learning, testing algorithms, and practicing programming exercises.
          You agree <strong className="text-slate-100">not</strong> to use the
          terminal or execution APIs to:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
          <li>
            Execute cryptocurrency miners, fork bombs, infinite resource
            exhaustion scripts, or denial-of-service workloads.
          </li>
          <li>
            Attempt unauthorized access to host systems, sandbox escape,
            network scanning, or exploitation of third-party compilation APIs.
          </li>
          <li>
            Automate bulk scraping, spam, or abusive high-frequency requests
            that degrade availability for other learners.
          </li>
        </ul>
        <p className="text-slate-400 text-sm">
          We reserve the right to throttle, block, or suspend accounts that
          violate acceptable use standards.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="font-display font-semibold text-lg sm:text-xl text-white">
          3. Prepaid Learning Passes
        </h2>
        <p>
          Where paid access tiers are offered, EDOC provides digital prepaid
          learning passes granting access to designated features for a fixed
          validity window. Pass pricing, validity duration, and inclusions are
          clearly stated before checkout. Prepaid passes do not automatically
          renew unless explicitly opted into at purchase. All payments are
          processed securely through our authorized payment gateway partner, and
          refunds are governed by our{' '}
          <a
            href="/refund-policy"
            onClick={(e) => {
              e.preventDefault();
              navigateToPath('/refund-policy');
            }}
            className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2"
          >
            Cancellation &amp; Refund Policy
          </a>
          .
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="font-display font-semibold text-lg sm:text-xl text-white">
          4. Intellectual Property
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-slate-300">
          <li>
            <strong className="text-slate-100">EDOC Platform Content:</strong>{' '}
            All platform software, interface designs, EDOC branding, curated
            curriculum materials, quizzes, and problem descriptions belong to
            EDOC Learning Platform and are licensed to you solely for personal,
            non-commercial educational use. Copying, scraping, or reselling
            curriculum modules without prior written permission is prohibited.
          </li>
          <li>
            <strong className="text-slate-100">Your Saved Code:</strong> You
            retain full ownership of original code snippets you author and save
            inside your EDOC workspace. You grant EDOC only the limited
            technical license necessary to store, compile, execute, and display
            your code back to you.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="font-display font-semibold text-lg sm:text-xl text-white">
          5. Service Availability &amp; Disclaimers
        </h2>
        <p>
          EDOC is provided on an &ldquo;as is&rdquo; and &ldquo;as
          available&rdquo; basis for educational purposes. While we strive for
          high availability, temporary interruptions may occur during
          maintenance or upstream compiler/API outages. To the maximum extent
          permitted by applicable law, EDOC is not liable for indirect or
          consequential damages arising from platform downtime or code executed
          in the sandbox.
        </p>
      </section>

      <section className="space-y-2 border-t border-slate-800/80 pt-6">
        <h2 className="font-display font-semibold text-base text-white">
          6. Contact &amp; Governing Inquiries
        </h2>
        <p className="text-slate-400 text-sm">
          Questions regarding these Terms &amp; Conditions can be directed to{' '}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2"
          >
            {SUPPORT_EMAIL}
          </a>{' '}
          ({OPERATING_LOCATION}).
        </p>
      </section>
    </div>
  </article>
);

const RefundPolicyContent: React.FC = () => (
  <article className="space-y-8">
    <header className="space-y-3 border-b border-slate-800/80 pb-6">
      <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
        <ReceiptText className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Billing &amp; Digital Passes</span>
        <span className="text-slate-600" aria-hidden="true">
          ·
        </span>
        <span className="text-slate-400">Updated {LAST_UPDATED}</span>
      </div>
      <h1 className="font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
        Cancellation &amp; Refund Policy
      </h1>
      <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed max-w-2xl">
        This policy explains how cancellations, non-auto-renewing digital
        prepaid learning passes, and refunds for failed or duplicate payments
        are handled on EDOC Learning Platform.
      </p>
    </header>

    <div className="space-y-7 text-sm sm:text-[15px] text-slate-300 leading-relaxed">
      <section className="space-y-2.5">
        <h2 className="font-display font-semibold text-lg sm:text-xl text-white">
          1. Non-Auto-Renewing Digital Prepaid Learning Passes
        </h2>
        <p>
          EDOC learning passes are offered as one-time,{' '}
          <strong className="text-slate-100">
            non-auto-renewing digital prepaid passes
          </strong>{' '}
          for the duration specified at checkout. Because passes expire
          automatically at the end of their validity period without recurring
          auto-debit, you do not need to cancel a subscription to avoid future
          charges.
        </p>
        <p>
          Since digital curriculum modules and workspace access are delivered
          immediately upon successful payment, activated prepaid passes are
          generally non-refundable once access has been provisioned, except in
          the billing error scenarios outlined below.
        </p>
      </section>

      <section className="rounded-xl bg-[#0b101d] border border-slate-800/90 p-5 sm:p-6 space-y-3">
        <h2 className="font-display font-semibold text-lg text-white">
          2. Refunds for Duplicate or Failed Payments (5–7 Business Days)
        </h2>
        <p>
          You are eligible for a full refund of any erroneous charge in the
          following cases:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-slate-300">
          <li>
            <strong className="text-slate-100">Duplicate Payments:</strong> Your
            account was charged more than once for the same learning pass order.
          </li>
          <li>
            <strong className="text-slate-100">
              Failed Payment with Debit:
            </strong>{' '}
            Funds were deducted from your bank/card/UPI account, but the
            transaction failed and your learning pass was not activated.
          </li>
          <li>
            <strong className="text-slate-100">
              Verified Technical Provisioning Error:
            </strong>{' '}
            A verified platform issue prevented your purchased pass from being
            delivered within 48 hours of payment confirmation.
          </li>
        </ul>
        <p className="text-slate-200 pt-1">
          Once verified and approved, refunds are processed back to your{' '}
          <strong className="text-white">original payment method</strong> within{' '}
          <strong className="text-cyan-300">5–7 business days</strong> (final
          posting times depend on your issuing bank or payment provider).
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="font-display font-semibold text-lg sm:text-xl text-white">
          3. How to Request a Refund or Billing Review
        </h2>
        <p>
          To report a duplicate charge, failed payment debit, or billing issue,
          please email our support team at{' '}
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=EDOC%20Refund%20Request`}
            className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2 font-medium"
          >
            {SUPPORT_EMAIL}
          </a>{' '}
          with the following details:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
          <li>Your registered EDOC email address</li>
          <li>Payment gateway transaction ID or order reference number</li>
          <li>Date and amount of the transaction</li>
          <li>Brief description (and screenshot, if available) of the issue</li>
        </ul>
        <p className="text-slate-400 text-sm">
          We review and respond to all billing support inquiries within{' '}
          {RESPONSE_TIME}.
        </p>
      </section>
    </div>
  </article>
);

const ContactUsContent: React.FC = () => (
  <article className="space-y-8">
    <header className="space-y-3 border-b border-slate-800/80 pb-6">
      <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
        <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Support &amp; Compliance Desk</span>
        <span className="text-slate-600" aria-hidden="true">
          ·
        </span>
        <span className="text-slate-400">EDOC Learning Platform</span>
      </div>
      <h1 className="font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
        Contact Us
      </h1>
      <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed max-w-2xl">
        Reach out to the EDOC team for account assistance, data deletion
        requests, billing or refund inquiries, technical issues, or compliance
        verification.
      </p>
    </header>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="rounded-xl bg-[#0b101d] border border-slate-800/90 p-5 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
          <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Support Email</span>
        </div>
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="block text-sm sm:text-base font-display font-semibold text-white hover:text-cyan-300 transition-colors break-all"
        >
          {SUPPORT_EMAIL}
        </a>
        <p className="text-xs text-slate-400 leading-relaxed">
          Primary channel for support, billing/refunds, privacy, and account
          deletion requests.
        </p>
      </div>

      <div className="rounded-xl bg-[#0b101d] border border-slate-800/90 p-5 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
          <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Operating Location</span>
        </div>
        <p className="text-sm sm:text-base font-display font-semibold text-white">
          {OPERATING_LOCATION}
        </p>
        <p className="text-xs text-slate-400 leading-relaxed">
          Digital learning platform operated from Andhra Pradesh, India.
        </p>
      </div>

      <div className="rounded-xl bg-[#0b101d] border border-slate-800/90 p-5 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
          <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Response Time</span>
        </div>
        <p className="text-sm sm:text-base font-display font-semibold text-white">
          {RESPONSE_TIME}
        </p>
        <p className="text-xs text-slate-400 leading-relaxed">
          Standard support hours: Monday to Friday, Indian Standard Time (IST).
        </p>
      </div>
    </div>

    <section className="rounded-xl bg-[#0b101d] border border-slate-800/90 p-6 space-y-4">
      <h2 className="font-display font-semibold text-lg text-white">
        How to Help Us Resolve Your Request Faster
      </h2>
      <ul className="list-disc pl-5 space-y-2 text-sm text-slate-300 leading-relaxed">
        <li>
          <strong className="text-slate-100">Account &amp; Data Deletion:</strong>{' '}
          Email from your registered account address with subject{' '}
          <code className="font-mono text-xs text-cyan-300 bg-slate-900 px-1.5 py-0.5 rounded">
            Account Deletion Request
          </code>
          .
        </li>
        <li>
          <strong className="text-slate-100">
            Payment &amp; Refund Support:
          </strong>{' '}
          Include your order/transaction ID, payment date, and registered email
          so we can verify and initiate eligible refunds within 5–7 business
          days.
        </li>
        <li>
          <strong className="text-slate-100">Technical Assistance:</strong>{' '}
          Share the module name (e.g., Curriculum, Terminal, SQL Workbench, DSA)
          and a brief description of the issue.
        </li>
      </ul>
      <div className="pt-2">
        <a
          href={`mailto:${SUPPORT_EMAIL}?subject=EDOC%20Support%20Inquiry`}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-xs sm:text-sm transition-colors whitespace-nowrap"
        >
          <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Email {SUPPORT_EMAIL}</span>
        </a>
      </div>
    </section>
  </article>
);
