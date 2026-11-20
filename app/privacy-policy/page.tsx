import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/legal-page-shell";

export const metadata: Metadata = {
  title: "Privacy Policy | Hikaru Bouken",
  description:
    "Learn how Hikaru Bouken collects, uses, protects, and manages your personal information.",
};

function PolicySection({
  title,
  japaneseTitle,
  children,
}: {
  title: string;
  japaneseTitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b border-slate-100 pb-2">
        <h2 className="text-base md:text-lg font-black text-slate-900 tracking-tight">
          {title}
        </h2>

        <span className="text-red-600 font-bold">/</span>

        <span className="text-xs md:text-sm font-bold text-slate-500">
          {japaneseTitle}
        </span>
      </div>

      <div className="space-y-3">
        {children}
      </div>
    </section>
  );
}

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      title="Privacy Policy"
      japaneseTitle="プライバシーポリシー"
      subtitle="Your privacy matters. We are committed to protecting your personal information."
    >
      <PolicySection title="1. Introduction" japaneseTitle="はじめに">
        <p>
          Hikaru Bouken is an online store offering outdoor equipment and
          adventure products for activities such as hiking, camping, and
          outdoor exploration.
        </p>

        <p>
          This Privacy Policy explains what personal information may be
          collected when you use our website, how we use that information,
          when it may be shared, and the choices available to you.
        </p>

        <p>
          By using our website, you acknowledge that your information may be
          handled as described in this policy.
        </p>
      </PolicySection>

      <PolicySection title="2. Information We Collect" japaneseTitle="収集する情報">
        <p>Depending on how you use our website, we may collect:</p>

        <ul className="list-disc pl-6 space-y-2">
          <li>
            <strong className="text-slate-800">Account information:</strong>{" "}
            Your name, email address, profile details, and authentication
            information when you create or manage an account.
          </li>

          <li>
            <strong className="text-slate-800">Order information:</strong>{" "}
            Products purchased, quantities, order totals, order history,
            delivery details, recipient information, and order status.
          </li>

          <li>
            <strong className="text-slate-800">Shopping activity:</strong>{" "}
            Products added to your cart, wishlist items, and relevant shopping
            preferences.
          </li>

          <li>
            <strong className="text-slate-800">Payment information:</strong>{" "}
            Payment method, payment status, and transaction references needed
            to process or verify an order.
          </li>

          <li>
            <strong className="text-slate-800">Communications:</strong>{" "}
            Information you provide when contacting our customer support team.
          </li>

          <li>
            <strong className="text-slate-800">Technical information:</strong>{" "}
            Information such as browser type, device information, IP address,
            access timestamps, and security logs where collected by our
            website infrastructure.
          </li>
        </ul>

        <p>
          Please do not send full payment card numbers, security codes, or
          passwords through customer support messages or email.
        </p>
      </PolicySection>

      <PolicySection title="3. How We Use Your Information" japaneseTitle="個人情報の利用目的">
        <p>We may use collected information to:</p>

        <ul className="list-disc pl-6 space-y-2">
          <li>Create and manage your customer account.</li>
          <li>Process orders and coordinate product deliveries.</li>
          <li>Maintain your cart, wishlist, and order history.</li>
          <li>Verify payments and manage order status.</li>
          <li>Respond to questions and customer support requests.</li>
          <li>Protect our website against fraud, abuse, and unauthorized access.</li>
          <li>Maintain, troubleshoot, and improve our website and services.</li>
          <li>Meet applicable legal and record-keeping requirements.</li>
        </ul>
      </PolicySection>

      <PolicySection title="4. Payment Processing" japaneseTitle="決済処理">
        <p>
          Our store may offer payment methods such as card payments and Cash
          on Delivery (COD), depending on availability at checkout.
        </p>

        <p>
          Payment-related information may be processed by payment service
          providers involved in completing a transaction. These providers
          handle information according to their own privacy policies and
          applicable requirements.
        </p>

        <p>
          We may receive transaction references and payment status information
          to confirm and manage your order.
        </p>
      </PolicySection>

      <PolicySection title="5. How We Share Information" japaneseTitle="情報の共有">
        <p>
          We do not sell your personal information to third parties. We may
          share information when reasonably necessary with:
        </p>

        <ul className="list-disc pl-6 space-y-2">
          <li>
            Service providers supporting website hosting, authentication,
            database operations, and technical infrastructure.
          </li>
          <li>
            Payment providers that help process or verify transactions.
          </li>
          <li>
            Shipping and delivery providers that fulfill customer orders.
          </li>
          <li>
            Professional advisers or authorities where disclosure is required
            by applicable law.
          </li>
        </ul>

        <p>
          We aim to limit shared information to what is needed for the
          relevant service or purpose.
        </p>
      </PolicySection>

      <PolicySection title="6. Cookies and Session Technologies" japaneseTitle="Cookieとセッション技術">
        <p>
          Our website may use essential cookies or similar technologies to
          maintain authentication sessions, support website security, and
          provide core shopping functions.
        </p>

        <p>
          Disabling essential cookies in your browser may affect sign-in,
          account access, or other website functionality.
        </p>
      </PolicySection>

      <PolicySection title="7. Data Retention" japaneseTitle="データの保持">
        <p>
          We retain personal information for as long as reasonably necessary
          to provide our services, manage accounts and orders, resolve
          disputes, maintain security, and meet applicable legal obligations.
        </p>

        <p>
          When information is no longer needed, we may delete it or take
          reasonable steps to de-identify it, subject to applicable
          requirements.
        </p>
      </PolicySection>

      <PolicySection title="8. Data Security" japaneseTitle="データの安全管理">
        <p>
          We use reasonable technical and organizational measures intended
          to protect personal information against unauthorized access,
          alteration, disclosure, or destruction.
        </p>

        <p>
          However, no website, storage system, or internet transmission can
          be guaranteed to be completely secure. You should also keep your
          account password confidential and notify us if you suspect
          unauthorized account activity.
        </p>
      </PolicySection>

      <PolicySection title="9. Your Privacy Choices" japaneseTitle="プライバシーに関する選択">
        <p>
          Depending on the laws that apply to you, you may have rights to
          request access to, correction of, or deletion of your personal
          information, or to object to or restrict certain processing.
        </p>

        <p>
          You can also manage certain account information through your
          account settings. For privacy-related requests, contact us using
          the email address below.
        </p>
      </PolicySection>

      <PolicySection title="10. Children's Privacy" japaneseTitle="子どものプライバシー">
        <p>
          Our website is intended for people who are legally able to use
          online shopping services in their place of residence. Children
          should not create accounts or submit personal information without
          the involvement and permission of a parent or legal guardian where
          required by law.
        </p>

        <p>
          If you believe a child has provided personal information
          improperly, please contact us so we can review the request.
        </p>
      </PolicySection>

      <PolicySection title="11. Third-Party Websites" japaneseTitle="第三者ウェブサイト">
        <p>
          Our website may contain links to third-party websites or services.
          We do not control their content, privacy practices, or security.
          You should review the privacy policy of each third-party service
          before providing personal information.
        </p>
      </PolicySection>

      <PolicySection title="12. International Data Processing" japaneseTitle="国際的なデータ処理">
        <p>
          Some of our technical and service providers may process information
          in countries other than your country of residence. Where required,
          we will take steps intended to ensure that such processing is
          handled in accordance with applicable data protection requirements.
        </p>
      </PolicySection>

      <PolicySection title="13. Changes to This Policy" japaneseTitle="本ポリシーの変更">
        <p>
          We may update this Privacy Policy when our services, practices,
          or applicable requirements change. The latest version will be
          published on this page with its updated revision date.
        </p>
      </PolicySection>

      <PolicySection title="14. Contact Us" japaneseTitle="お問い合わせ">
        <p>
          For questions, privacy requests, or concerns about this policy,
          contact the Hikaru Bouken support team:
        </p>

        <p>
          Email:{" "}
          <a
            href="mailto:support@hikarubouken.com"
            className="font-semibold text-red-600 hover:underline"
          >
            support@hikarubouken.com
          </a>
        </p>

        <p>
          You can also visit our{" "}
          <Link href="/" className="font-semibold text-red-600 hover:underline">
            website
          </Link>
          .
        </p>
      </PolicySection>
    </LegalPageShell>
  );
}