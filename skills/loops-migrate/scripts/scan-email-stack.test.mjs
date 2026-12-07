import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	mkdtempSync,
	mkdirSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scanner = join(dirname(fileURLToPath(import.meta.url)), "scan-email-stack.mjs");

const withRepository = (files, callback) => {
	const root = mkdtempSync(join(tmpdir(), "loops-email-scan-"));
	try {
		execFileSync("git", ["init", "--quiet", root]);
		for (const [file, contents] of Object.entries(files)) {
			const path = join(root, file);
			mkdirSync(dirname(path), { recursive: true });
			writeFileSync(path, contents);
		}
		const output = execFileSync(process.execPath, [scanner, "--root", root], {
			encoding: "utf8",
		});
		callback(JSON.parse(output));
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
};

test("finds framework and Python sends without treating documentation as code", () => {
	withRepository(
		{
			".gitignore": ".env.*\n.venv/\n",
			".env.local": "RESEND_API_KEY=do-not-print-this\n",
			"README.md": "Example only: import Resend from 'resend'; resend.emails.send({});\n",
			"auth.ts": "export const emailVerification = true;\nemailSender.send(message);\n",
			"emailSender.wasp.ts": "import { type EmailSender } from '@wasp.sh/spec';\nexport const sender: EmailSender = { provider: 'Dummy', defaultFrom: { email: 'me@example.com' } };\n",
			"production/app.diff": "+export const sender: EmailSender = { provider: 'SMTP', defaultFrom: { email: 'hello@example.com' } };\n",
			"emails.ts": "export const getVerificationEmailContent = () => ({ subject: 'Verify' });\nexport const getPasswordResetEmailContent = () => ({ subject: 'Reset' });\n",
			"mail.py": "import smtplib\nsmtp = smtplib.SMTP('localhost')\nsmtp.send_message(message)\n",
			"package.json": JSON.stringify({
				dependencies: { "@aws-sdk/client-ses": "1.0.0" },
			}),
		},
		(result) => {
			assert.ok(
				result.providerPackages.some(
					(item) => item.package === "@aws-sdk/client-ses",
				),
			);
			assert.ok(
				result.sendCandidates.some(
					(item) => item.file === "auth.ts" && item.kind === "sender adapter",
				),
			);
			assert.ok(
				result.sendCandidates.some(
					(item) => item.file === "mail.py" && item.kind === "SMTP send",
				),
			);
			assert.equal(
				result.providerReferences.some((item) => item.file === "README.md"),
				false,
			);
			assert.equal(
				result.sendCandidates.some((item) => item.file === "README.md"),
				false,
			);
			assert.ok(result.environmentFiles.includes(".env.local"));
			assert.ok(result.environmentVariables.includes("RESEND_API_KEY"));
			assert.equal(JSON.stringify(result).includes("do-not-print-this"), false);
			assert.ok(
				result.emailAdapterReferences.some(
					(item) => item.file === "emailSender.wasp.ts",
				),
			);
			assert.ok(
				result.emailAdapterReferences.some(
					(item) => item.file === "production/app.diff",
				),
			);
			assert.ok(
				result.authEmailReferences.some((item) => item.file === "emails.ts"),
			);
			assert.ok(
				result.warnings.some((warning) =>
					warning.startsWith("A framework email adapter"),
				),
			);
		},
	);
});

test("detects provider dependencies in non-JavaScript manifests", () => {
	withRepository({ "requirements.txt": "sendgrid==6.11.0\n" }, (result) => {
		assert.ok(
			result.providerPackages.some((item) => item.package === "sendgrid"),
		);
	});
});

test("warns when even a small repository has no email candidates", () => {
	withRepository({ "main.py": "print('hello')\n" }, (result) => {
		assert.equal(result.counts.candidateFiles, 0);
		assert.ok(result.warnings.some((warning) => warning.startsWith("No email candidates")));
	});
});

for (const [name, file, source, kind, lines] of [
	[
		"SendGrid mail send", "mail.js",
		"const sgMail = require('@sendgrid/mail');\nsgMail.send({ to, subject });",
		"provider client call", [2],
	],
	[
		"SendGrid marketing contact request", "contacts.js",
		"import client from '@sendgrid/client';\nclient.request({\n  method: 'PUT',\n  url: '/v3/marketing/contacts',\n  body: { contacts },\n});",
		"provider client call", [2],
	],
	[
		"Resend batch send and contact changes", "resend.js",
		"import { Resend } from 'resend';\nconst resend = new Resend(key);\nresend.batch.send(messages);\nresend.contacts.create(contact);\nresend.contacts.update(contact);\nresend.contacts.upsert(contact);\nresend.contacts.add(contact);",
		"provider client call", [3, 4, 5, 6, 7],
	],
	[
		"Resend Svix webhook", "pages/api/webhooks/resend.ts",
		"import { Webhook } from 'svix';\nexport default function handler(req) {\n  new Webhook(secret).verify(req.body, req.headers);\n}",
		"provider callback", [1, 2],
	],
	[
		"Postmark template and batch sends", "postmark.js",
		"import { ServerClient } from 'postmark';\nconst client = new ServerClient(key);\nclient.sendEmailWithTemplate(message);\nclient.sendEmailBatch(messages);",
		"provider client call", [3, 4],
	],
	[
		"Customer.io Python identify, track, and send", "customer.py",
		"from customerio import CustomerIO, APIClient, SendEmailRequest\ncio = CustomerIO(site_id, key)\napi = APIClient(token)\ncio.identify(id=user_id)\ncio.track(customer_id=user_id, name='signup')\napi.send_email(SendEmailRequest(to=email))",
		"provider client call", [4, 5, 6],
	],
	[
		"Customer.io Flask event route", "events.py",
		"@events.post('/customerio/events')\ndef receive_event():\n    return '', 204",
		"provider callback", [1],
	],
	[
		"SendGrid Express event route", "router.js",
		"r.post('/sendgrid/events', receiveEvents);",
		"provider callback", [1],
	],
	[
		"FastAPI webhook route", "routes.py",
		"@router.post(path='/webhooks/provider')\nasync def webhook(): pass",
		"provider callback", [1],
	],
	[
		"Next.js App Router callback", "app/api/sendgrid/events/route.ts",
		"export async function POST(request) {}",
		"provider callback", [1],
	],
	[
		"provider signature headers", "verify.py",
		"verify(request.headers['X-CIO-Signature'])\nverify(request.headers['X-Twilio-Email-Event-Webhook-Signature'])",
		"provider callback", [1, 2],
	],
	[
		"provider REST fetch calls", "rest.js",
		"fetch('https://api.customer.io/v1/messages');\nfetch('/marketing');\nfetch('/contacts');\nfetch('/lists');\nfetch('/health');",
		"provider client call", [1, 2, 3, 4],
	],
	[
		"Mandrill message methods", "mandrill.js",
		"import mailchimp from '@mailchimp/mailchimp_transactional';\nclient.messages.send(message);\nclient.messages.sendTemplate(message);",
		"provider client call", [2, 3],
	],
]) {
	test(`finds ${name}`, () => {
		withRepository({ [file]: source }, (result) => {
			const matches = result.sendCandidates.filter((candidate) => candidate.kind === kind);
			assert.deepEqual(matches, lines.map((line) => ({ kind, file, line })));
		});
	});
}

test("discovers Customer.io and both Mailchimp integrations", () => {
	const packages = {
		"customerio-node": "Customer.io",
		customerio: "Customer.io",
		"@mailchimp/mailchimp_transactional": "Mailchimp Transactional",
		mailchimp_transactional: "Mailchimp Transactional",
		mandrill: "Mailchimp Transactional",
		"@mailchimp/mailchimp_marketing": "Mailchimp Marketing",
		mailchimp_marketing: "Mailchimp Marketing",
	};
	const sources = {
		"customer.cjs": ["Customer.io", "const cio = require('customerio-node');\nfetch('https://track.customer.io/api/v1');"],
		"transactional.py": ["Mailchimp Transactional", "import mailchimp_transactional\nimport mandrill"],
		"mandrill.js": ["Mailchimp Transactional", "fetch('https://mandrillapp.com/api/1.0/messages/send');"],
		"marketing.py": ["Mailchimp Marketing", "import mailchimp_marketing"],
		"marketing.js": ["Mailchimp Marketing", "import client from '@mailchimp/mailchimp_marketing';"],
	};
	withRepository(
		{
			"package.json": JSON.stringify({
				dependencies: Object.fromEntries(
					["customerio-node", "@mailchimp/mailchimp_transactional", "mandrill", "@mailchimp/mailchimp_marketing"]
						.map((name) => [name, "1.0.0"]),
				),
			}),
			"requirements.txt": "customerio\nmailchimp_transactional\nmailchimp_marketing\n",
			...Object.fromEntries(Object.entries(sources).map(([file, [, source]]) => [file, source])),
		},
		(result) => {
			assert.deepEqual(
				Object.fromEntries(result.providerPackages.map((item) => [item.package, item.provider])),
				packages,
			);
			for (const [file, [provider, source]] of Object.entries(sources)) {
				assert.deepEqual(
					result.providerReferences.filter((item) => item.file === file),
					source.split("\n").map((_, index) => ({ provider, file, line: index + 1 })),
				);
			}
		},
	);
});

test("ignores documentation examples and generic calls outside provider files", () => {
	withRepository(
		{
			"README.md": "const sgMail = require('@sendgrid/mail');\nsgMail.send(message);",
			"worker.js": "queue.send(job);\nanalytics.track('signup');\nfetch('/lists');\nr.post('/analytics/events', handler);",
		},
		(result) => {
			assert.deepEqual(result.sendCandidates, []);
			assert.deepEqual(result.providerReferences, []);
		},
	);
});
