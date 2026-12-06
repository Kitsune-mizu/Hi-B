import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/legal-page-shell";

export const metadata: Metadata = {
  title: "Terms of Service | Hikaru Bouken",
  description:
    "Read the terms and conditions for using the Hikaru Bouken online store and purchasing our products.",
};

function TermsSection({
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

export default function TermsOfServicePage() {
  return (
    <LegalPageShell
      title="Terms of Service"
      japaneseTitle="ご利用規約"
      subtitle="The guidelines and conditions for your journey with Hikaru Bouken."
    >
      <TermsSection title="1. Agreement to These Terms" japaneseTitle="本規約への同意">
        <p>
          Welcome to Hikaru Bouken. By accessing or using our website,
          creating an account, or placing an order, you agree to these Terms
          of Service.
        </p>

        <p>
          Please read these terms carefully before using our website. If
          you do not agree with them, you should not use the services.
        </p>
      </TermsSection>

      <TermsSection title="2. About Hikaru Bouken" japaneseTitle="Hikaru Boukenについて">
        <p>
          Hikaru Bouken is an online store offering outdoor equipment and
          adventure products, including items for hiking, camping, and
          outdoor exploration.
        </p>

        <p>
          Product availability, categories, descriptions, and services
          may change as our store develops.
        </p>
      </TermsSection>

      <TermsSection title="3. Customer Accounts" japaneseTitle="お客様アカウント">
        <p>
          Some website features require you to create a customer account.
          When registering, you agree to provide accurate and current
          information and to update it when necessary.
        </p>

        <ul className="list-disc pl-6 space-y-2">
          <li>Keep your login credentials confidential.</li>
          <li>Do not share access to your account with unauthorized users.</li>
          <li>Notify us if you suspect unauthorized account access.</li>
          <li>Use your account only for lawful and legitimate purposes.</li>
        </ul>

        <p>
          You are responsible for activity performed through your account
          to the extent permitted by applicable law.
        </p>
      </TermsSection>

      <TermsSection title="4. Products and Descriptions" japaneseTitle="商品および商品説明">
        <p>
          We make reasonable efforts to display product descriptions,
          photographs, specifications, prices, and availability accurately.
        </p>

        <p>
          However, actual product appearance may vary slightly due to
          lighting, display settings, manufacturing updates, or other
          factors. Product details and availability may also change
          without prior notice.
        </p>

        <p>
          Please review product specifications, sizing, materials, and
          intended use before placing an order.
        </p>
      </TermsSection>

      <TermsSection title="5. Prices and Charges" japaneseTitle="価格および料金">
        <p>
          Product prices, applicable taxes, shipping charges, and other
          fees will be displayed during the shopping and checkout process
          where applicable.
        </p>

        <p>
          The final amount presented before you submit your order is the
          amount you should review and approve.
        </p>

        <p>
          If a clear pricing or listing error occurs, we may contact you
          before processing the order to explain the issue and discuss
          the available options.
        </p>
      </TermsSection>

      <TermsSection title="6. Orders and Acceptance" japaneseTitle="注文および注文の承諾">
        <p>
          Adding a product to your cart or wishlist does not guarantee
          that the product will remain available or that an order has
          been accepted.
        </p>

        <p>
          An order is submitted when you complete the checkout process.
          We may review order details and availability before fulfillment.
        </p>

        <p>
          We may decline, suspend, or cancel an order where reasonably
          necessary because of unavailable stock, suspected fraud,
          incorrect listing information, payment issues, or other
          legitimate operational reasons, subject to applicable law.
        </p>
      </TermsSection>

      <TermsSection title="7. Payment Methods" japaneseTitle="お支払い方法">
        <p>
          Available payment methods are displayed during checkout and
          may include:
        </p>

        <ul className="list-disc pl-6 space-y-2">
          <li>Credit or debit card payments.</li>
          <li>Cash on Delivery (COD), where available.</li>
        </ul>

        <p>
          A payment is considered completed according to the confirmation
          received through the relevant payment method or provider.
        </p>

        <p>
          You agree to provide accurate payment and billing information
          and to use a payment method that you are authorized to use.
        </p>
      </TermsSection>

      <TermsSection title="8. Shipping and Delivery" japaneseTitle="配送およびお届け">
        <p>
          Available delivery methods and charges are shown during checkout.
          Depending on the destination and product availability, these
          may include Standard, Express, or Overnight delivery.
        </p>

        <p>
          Delivery estimates are provided for planning purposes and may be
          affected by courier operations, weather, customs procedures,
          remote destinations, or circumstances outside our reasonable
          control.
        </p>

        <p>
          Please ensure that the recipient name, delivery address, and
          contact details provided at checkout are accurate.
        </p>
      </TermsSection>

      <TermsSection title="9. Returns, Exchanges, and Refunds" japaneseTitle="返品・交換・返金">
        <p>
          Return, exchange, cancellation, and refund requests are subject
          to the return and refund conditions communicated by Hikaru
          Bouken at the time of purchase and to any consumer rights that
          cannot legally be excluded.
        </p>

        <p>
          Before returning a product, contact our support team for
          instructions. Do not send products to an address that has not
          been confirmed by our team.
        </p>

        <p>
          Any applicable eligibility requirements, exclusions, return
          shipping arrangements, and refund methods should be reviewed
          before completing your purchase.
        </p>
      </TermsSection>

      <TermsSection title="10. Safe and Proper Product Use" japaneseTitle="商品の安全かつ適切な使用">
        <p>
          Our products may be intended for hiking, camping, travel, and
          other outdoor activities. You are responsible for checking that
          a product is suitable for your intended activity and conditions.
        </p>

        <p>
          Follow product labels, manufacturer instructions, safety
          information, and recommended usage limits. Outdoor activities
          can involve inherent risks, and using outdoor equipment does
          not eliminate those risks.
        </p>
      </TermsSection>

      <TermsSection title="11. Acceptable Website Use" japaneseTitle="ウェブサイトの適切な利用">
        <p>You agree not to:</p>

        <ul className="list-disc pl-6 space-y-2">
          <li>Use the website for fraudulent or unlawful activities.</li>
          <li>Attempt to gain unauthorized access to accounts or systems.</li>
          <li>Interfere with website operation or security.</li>
          <li>Submit false, misleading, or abusive information.</li>
          <li>Use automated methods to disrupt or misuse our services.</li>
          <li>Copy or exploit website content in violation of applicable rights.</li>
        </ul>
      </TermsSection>

      <TermsSection title="12. Intellectual Property" japaneseTitle="知的財産権">
        <p>
          Website content, branding, logos, design elements, text,
          graphics, and other materials may be protected by intellectual
          property laws.
        </p>

        <p>
          Unless otherwise stated, these materials belong to Hikaru
          Bouken or their respective rights holders. You may not copy,
          reproduce, distribute, or commercially exploit them without
          appropriate permission.
        </p>
      </TermsSection>

      <TermsSection title="13. Third-Party Services" japaneseTitle="第三者サービス">
        <p>
          Our website may rely on third-party services for payment
          processing, delivery, hosting, authentication, or other
          functionality.
        </p>

        <p>
          Those services may be subject to their own terms, policies,
          and conditions. Hikaru Bouken is not responsible for the
          independent terms or privacy practices of third-party
          websites and services.
        </p>
      </TermsSection>

      <TermsSection title="14. Website Availability" japaneseTitle="ウェブサイトの利用可能性">
        <p>
          We aim to keep our website available and functioning properly.
          However, access may occasionally be interrupted by maintenance,
          updates, technical issues, or circumstances beyond our control.
        </p>

        <p>
          We may modify, suspend, or discontinue certain website features
          when reasonably necessary.
        </p>
      </TermsSection>

      <TermsSection title="15. Limitation of Liability" japaneseTitle="責任の制限">
        <p>
          To the extent permitted by applicable law, Hikaru Bouken will
          not be responsible for indirect or consequential losses arising
          from the use of our website or services.
        </p>

        <p>
          Nothing in these terms excludes or limits liability, consumer
          rights, or remedies that cannot legally be excluded or limited
          under the laws applicable to your purchase.
        </p>
      </TermsSection>

      <TermsSection title="16. Changes to These Terms" japaneseTitle="本規約の変更">
        <p>
          We may update these Terms of Service when our website,
          services, or business practices change.
        </p>

        <p>
          The revised terms will be published on this page with an
          updated revision date. Your continued use of the website
          after an update constitutes use under the revised terms,
          to the extent permitted by applicable law.
        </p>
      </TermsSection>

      <TermsSection title="17. Applicable Law and Disputes" japaneseTitle="準拠法および紛争">
        <p>
          These terms are subject to the laws applicable to the seller
          and the relevant transaction. Any dispute will be handled
          through the applicable dispute resolution process or
          competent authority.
        </p>

        <p>
          Nothing in this section is intended to remove mandatory
          consumer protections available under the laws that apply
          to you.
        </p>
      </TermsSection>

      <TermsSection title="18. Contact Us" japaneseTitle="お問い合わせ">
        <p>
          For questions about these Terms of Service, orders, or
          website usage, contact:
        </p>

        <p>
          Hikaru Bouken Support
          <br />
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
      </TermsSection>
    </LegalPageShell>
  );
}