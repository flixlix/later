import { createFileRoute } from "@tanstack/react-router";

import { DocsPage } from "../components/docs-page";
import {
  BUTTON_PRIMARY,
  CodeBlock,
  HomeAssistantIcon,
  PageHeader,
  Prose,
  Section,
  Step,
  Steps,
} from "../components/docs";
import { pageHead } from "../lib/head";
import { trackEvent } from "../lib/analytics";
import { ADD_INTEGRATION_LINK, HACS_LINK, PAGE, REPO_URL } from "../lib/site";

const page = PAGE.installation;

export const Route = createFileRoute("/installation")({
  head: () => pageHead(page),
  component: Installation,
});

function Installation() {
  return (
    <DocsPage page={page}>
      <PageHeader
        eyebrow="Get started"
        title="Installation"
        description="Later needs Home Assistant 2026.3 or newer. The card ships inside the integration: there is no separate card download and no dashboard resource to add."
      />

      <Section id="hacs" title="HACS (recommended)">
        <Steps>
          <Step title="Open Later in HACS">
            <p>
              The button opens Later in your own Home Assistant. You can also search for it in HACS.
            </p>
            <a
              href={HACS_LINK}
              onClick={() => trackEvent("Open in Home Assistant", { link: "hacs" })}
              target="_blank"
              rel="noopener noreferrer"
              className={BUTTON_PRIMARY}
            >
              <HomeAssistantIcon /> Open Later in HACS
            </a>
          </Step>
          <Step title="Download it and restart">
            <p>
              Select <strong className="text-foreground font-semibold">Download</strong>, then
              restart Home Assistant.
            </p>
          </Step>
          <Step title="Add the integration">
            <p>
              It has no options. By hand it is under Settings → Devices & services → Add integration
              → Later.
            </p>
            <a
              href={ADD_INTEGRATION_LINK}
              onClick={() => trackEvent("Open in Home Assistant", { link: "integration" })}
              target="_blank"
              rel="noopener noreferrer"
              className={BUTTON_PRIMARY}
            >
              <HomeAssistantIcon /> Add the integration
            </a>
          </Step>
          <Step title="Put the card on a dashboard">
            <p>
              Edit a dashboard, select{" "}
              <strong className="text-foreground font-semibold">Add card</strong> and pick{" "}
              <strong className="text-foreground font-semibold">Later</strong>, or paste this into
              the YAML editor. Reload the browser once if the card isn't listed yet.
            </p>
            <CodeBlock code="type: custom:later-card" />
          </Step>
        </Steps>
      </Section>

      <Section id="manual" title="Manual installation">
        <Prose>
          <ol>
            <li>
              Download <code>later.zip</code> from the{" "}
              <a
                href={`${REPO_URL}/releases/latest`}
                onClick={() => trackEvent("Download release")}
              >
                latest release
              </a>
              .
            </li>
            <li>
              Unpack it into a new folder <code>custom_components/later</code> in your Home
              Assistant config.
            </li>
            <li>Restart Home Assistant and add the integration and the card as above.</li>
          </ol>
        </Prose>
        <CodeBlock
          label="text"
          code={`
config/
  custom_components/
    later/
      __init__.py
      manifest.json
      www/later-card.js
      ...
`}
        />
      </Section>

      <Section id="verify" title="If the card shows an error">
        <Prose>
          <ul>
            <li>
              <strong>“The Later integration is not installed”</strong>: Home Assistant doesn't have
              the integration. Start at step 1.
            </li>
            <li>
              <strong>“Installed but not set up”</strong>: it was downloaded but not added under
              Devices & services. Do step 3.
            </li>
          </ul>
        </Prose>
      </Section>

      <Section id="how-the-card-loads" title="How the card is loaded">
        <Prose>
          <p>
            On startup the integration serves <code>www/later-card.js</code> at{" "}
            <code>/later/later-card.js</code> and registers it as an extra frontend module, so every
            dashboard can use <code>custom:later-card</code>. Remove any dashboard resource you
            added for it by hand.
          </p>
        </Prose>
      </Section>
    </DocsPage>
  );
}
