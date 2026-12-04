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
