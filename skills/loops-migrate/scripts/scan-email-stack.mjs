#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import {
	existsSync,
	readdirSync,
	readFileSync,
	statSync,
} from "node:fs";
import { basename, extname, join, resolve } from "node:path";

const rootArgumentIndex = process.argv.indexOf("--root");
if (rootArgumentIndex >= 0 && !process.argv[rootArgumentIndex + 1]) {
	throw new Error("Pass a repository path after --root.");
}
const root = resolve(
	rootArgumentIndex >= 0 ? process.argv[rootArgumentIndex + 1] : process.cwd(),
);

if (!existsSync(root)) {
	throw new Error(`Repository root does not exist: ${root}`);
}

const providerDefinitions = [
	{
		provider: "Amazon SES",
		packagePatterns: [/^@aws-sdk\/client-ses(?:v2)?$/],
		sourcePattern:
			/(?:from\s+|require\(\s*|import\(\s*)["']@aws-sdk\/client-ses(?:v2)?["']|new SES(?:v2)?Client\b|boto3\.client\(\s*["']ses["']/gi,
	},
	{
		provider: "Customer.io",
		packagePatterns: [/^customerio(?:-node)?$/],
		sourcePattern:
			/(?:from\s+|require\(\s*|import(?:\s+|\(\s*))[\"']customerio-node[\"']|\b(?:from|import)\s+customerio\b|\b(?:track|api)\.customer\.io\b/gi,
	},
	{
		provider: "Mailchimp Transactional",
		packagePatterns: [/^@mailchimp\/mailchimp_transactional$/, /^(?:mailchimp_transactional|mandrill)$/],
		sourcePattern:
			/(?:from\s+|require\(\s*|import(?:\s+|\(\s*))[\"'](?:@mailchimp\/mailchimp_transactional|mailchimp_transactional|mandrill)[\"']|\b(?:from|import)\s+(?:mailchimp_transactional|mandrill)\b|\bmandrillapp\.com\b/gi,
	},
	{
		provider: "Mailchimp Marketing",
		packagePatterns: [/^@mailchimp\/mailchimp_marketing$/, /^mailchimp_marketing$/],
		sourcePattern:
			/(?:from\s+|require\(\s*|import(?:\s+|\(\s*))[\"'](?:@mailchimp\/mailchimp_marketing|mailchimp_marketing)[\"']|\b(?:from|import)\s+mailchimp_marketing\b/gi,
	},
	{
		provider: "Mailgun",
		packagePatterns: [/^mailgun(?:\.js|-js)?$/, /^mailgun3$/, /^mailgun\/mailgun-php$/],
		sourcePattern:
			/(?:from\s+|require\(\s*|import\(\s*)["']mailgun(?:\.js|-js)?["']|\b(?:import|from)\s+mailgun\b|api\.mailgun\.net/gi,
	},
	{
		provider: "MailerSend",
		packagePatterns: [/^mailersend$/, /^mailersend\/mailersend$/],
		sourcePattern:
			/(?:from\s+|require\(\s*|import\(\s*)["']mailersend["']|\b(?:import|from)\s+mailersend\b|api\.mailersend\.com/gi,
	},
	{
		provider: "Nodemailer or SMTP",
		packagePatterns: [/^nodemailer$/],
		sourcePattern:
			/(?:from\s+|require\(\s*|import\(\s*)["']nodemailer["']|\b(?:import|from)\s+(?:nodemailer|smtplib)\b|\bsmtplib\.SMTP(?:_SSL)?\s*\(|createTransport\s*\(|\bsmtp:\/\//gi,
	},
	{
		provider: "Postmark",
		packagePatterns: [/^postmark$/, /^postmarker$/, /^wildbit\/postmark-php$/],
		sourcePattern:
			/(?:from\s+|require\(\s*|import\(\s*)["']postmark["']|\b(?:import|from)\s+postmark(?:er)?\b|api\.postmarkapp\.com/gi,
	},
	{
		provider: "Resend",
		packagePatterns: [/^resend$/, /^resend\/resend-php$/],
		sourcePattern:
			/(?:from\s+|require\(\s*|import\(\s*)["']resend["']|\bimport\s+resend\b|\bfrom\s+resend(?:\.|\s)|api\.resend\.com|new Resend\s*\(/gi,
	},
	{
		provider: "SendGrid",
		packagePatterns: [/^@sendgrid\//, /^sendgrid$/, /^sendgrid\/sendgrid$/, /^github\.com\/sendgrid\/sendgrid-go$/],
		sourcePattern:
			/(?:from\s+|require\(\s*|import\(\s*)["']@sendgrid\/[^"']+["']|\b(?:import|from)\s+sendgrid\b|api\.sendgrid\.com/gi,
	},
	{
		provider: "SparkPost",
		packagePatterns: [/^sparkpost$/, /^sparkpost\/sparkpost$/],
		sourcePattern:
			/(?:from\s+|require\(\s*|import\(\s*)["']sparkpost["']|\b(?:import|from)\s+sparkpost\b|api\.sparkpostapp\.com|api\.sparkpost\.com/gi,
	},
];

const providerPackages = providerDefinitions.flatMap((definition) =>
	definition.packagePatterns.map((pattern) => ({
		provider: definition.provider,
		pattern,
	})),
);

const rendererPackages = [
	{ renderer: "MJML", pattern: /^mjml(?:-|$)/ },
	{ renderer: "React Email", pattern: /^@react-email\/|^react-email$/ },
];

const providerSourcePatterns = providerDefinitions.map((definition) => ({
	provider: definition.provider,
	pattern: definition.sourcePattern,
}));

const featurePatterns = [
	{ feature: "attachments", pattern: /\battachments?\b/gi },
	{ feature: "campaign or bulk sending", pattern: /\b(?:campaign|broadcast|bulk)\b/gi },
	{ feature: "CC or BCC", pattern: /\b(?:cc|bcc)(?:Email)?\s*[:=]/g },
	{ feature: "contact synchronization", pattern: /\b(?:create|update|upsert|sync)(?:Contact|Subscriber|Recipient)\s*\(/g },
	{ feature: "custom sender", pattern: /\b(?:fromOverride|fromEmail|fromName|sender)\s*[:=]/g },
	{ feature: "events", pattern: /\b(?:sendEvent|trackEvent|eventName)\b/g },
	{ feature: "idempotency", pattern: /\bidempotency(?:Key|-key)?\b/gi },
	{ feature: "marketing intent", pattern: /\bmarketing\s*[:=]/g },
	{ feature: "provider callbacks", pattern: /\b(?:bounce|complaint|delivery|inbound)\b.{0,30}\bwebhook\b|\bwebhook\b.{0,30}\b(?:bounce|complaint|delivery|inbound)\b/gi },
	{ feature: "reply-to", pattern: /\breplyTo(?:Email)?\s*[:=]/g },
	{ feature: "scheduled or delayed delivery", pattern: /\b(?:scheduledAt|sendAt|deliverAt|delay|schedule)\s*[:=(]/gi },
	{ feature: "suppression or unsubscribe", pattern: /\b(?:suppression|unsubscribe|subscribed)\b/gi },
];

const sendPatterns = [
	{ kind: "helper call", pattern: /\b(?:sendEmail|sendMail|sendTransactionalEmail)\s*\(/g },
	{ kind: "provider method", pattern: /\.(?:emails\.send|sendEmail|sendMail|messages\.send|messages\.create)\s*\(/g },
	{ kind: "sender adapter", pattern: /\b(?:emailSender|emailClient|mailClient|mailer|transport|transporter)\s*\.\s*send\s*\(/gi },
	{ kind: "SMTP send", pattern: /\.(?:send_message|sendmail)\s*\(/g },
	{ kind: "event call", pattern: /\b(?:sendEvent|events\.send)\s*\(/g },
];

const providerClientPatterns = [
	{
		kind: "provider client call",
		pattern: /\.(?:send|send_email|sendEmail\w*|messages\.send\w*|contacts\.(?:create|update|upsert|add)|identify|track)\s*\(/g,
	},
	{
		kind: "provider client call",
		pattern: /(?:\.request|\bfetch)\s*\(\s*(?:\{[^{}]*?\burl["']?\s*:\s*)?["'\x60][^"'\x60\r\n]*?\b(?:contacts|marketing|lists|messages)\b[^"'\x60\r\n]*?["'\x60]/gi,
	},
];

const callbackRoutePattern =
	/\.\s*(?:post|get|put|patch|delete|all|use|route|api_route|add_api_route|add_url_rule)\s*\(\s*(?:path\s*=\s*)?["']([^"'\r\n]+)["']/gi;
const nextApiFilePattern = /(?:^|\/)(?:pages\/api\/.+|app\/api\/(?:.*\/)?route)\.[cm]?[jt]sx?$/i;
const nextApiHandlerPattern = /\bexport\s+(?:default\b|(?:async\s+)?function\s+(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b|const\s+(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*=)/g;
const callbackSignalPattern =
	/(?:from\s+|require\(\s*|import(?:\s+|\(\s*))["']svix["']|\b(?:from|import)\s+svix\b|\b(?:x-cio-signature|x-twilio-email-event-webhook-signature|x-postmark-signature|x-mandrill-signature)\b/gi;

const callbackProviderNames = new Set([
	...providerDefinitions.map(({ provider }) => provider.toLowerCase().replace(/[^a-z0-9]/g, "")),
	"ses", "smtp", "nodemailer", "mandrill", "mailchimp",
]);

const isCallbackPath = (path) => {
	if (/webhooks?/i.test(path)) return true;
	if (!/\bevents\b/i.test(path.replaceAll("_", "-"))) return false;
	return path.toLowerCase().split(/[\\/]/).some((segment) =>
		callbackProviderNames.has(segment.replace(/\.[cm]?[jt]sx?$/, "").replace(/[^a-z0-9]/g, "")) ||
		segment.split(/[-_.]/).some((part) => callbackProviderNames.has(part)),
	);
};

const authEmailPatterns = [
	{
		kind: "auth email",
		pattern:
			/\b(?:emailVerification|verificationEmail|passwordReset|passwordResetEmail|resetPasswordEmail|magicLinkEmail|getEmailContentFn|(?:Get)?(?:PasswordReset|Verification|MagicLink)EmailContent(?:Fn)?)\b/gi,
	},
];

const emailAdapterPatterns = [
	{
		kind: "framework email adapter",
		pattern:
			/\b(?:EmailSender|defaultFrom)\b|\bprovider\s*:\s*["'](?:Dummy|SMTP|SendGrid|Mailgun)["']/g,
	},
];

const sourceExtensions = new Set([
	".cjs",
	".cs",
	".diff",
	".go",
	".java",
	".js",
	".jsx",
	".kt",
	".mjs",
	".patch",
	".php",
	".py",
	".rb",
	".rs",
	".sh",
	".svelte",
	".ts",
	".tsx",
	".vue",
]);

const textExtensions = new Set([
	...sourceExtensions,
	".env",
	".html",
	".json",
	".md",
	".mjml",
	".toml",
	".xml",
	".yaml",
	".yml",
]);

const manifestNames = new Set([
	"composer.json",
	"Gemfile",
	"go.mod",
	"package.json",
	"pyproject.toml",
	"requirements.txt",
]);

const ignoredDirectories = new Set([
	".git",
	".cache",
	".direnv",
	".next",
	".output",
	".turbo",
	".venv",
	".yarn",
	"build",
	"coverage",
	"dist",
	"node_modules",
	"Pods",
	"target",
	"vendor",
]);

const runGit = (args) =>
	execFileSync("git", ["-C", root, ...args], {
		encoding: "utf8",
		stdio: ["ignore", "pipe", "ignore"],
	}).trim();

const isEnvironmentFile = (fileName) => /^\.env(?:\.|$)/.test(fileName);

let physicalFiles;
const listPhysicalFiles = () => {
	if (physicalFiles) return physicalFiles;
	physicalFiles = [];
	const walk = (directory, prefix = "") => {
		let entries;
		try {
			entries = readdirSync(directory, { withFileTypes: true });
		} catch {
			return;
		}
		for (const entry of entries) {
			if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
			const relativePath = join(prefix, entry.name);
			const absolutePath = join(directory, entry.name);
			if (entry.isDirectory()) walk(absolutePath, relativePath);
			else if (entry.isFile()) physicalFiles.push(relativePath);
		}
	};
	walk(root);
	return physicalFiles;
};

const listRepositoryFiles = () => {
	try {
		const output = execFileSync(
			"git",
			[
				"-C",
				root,
				"ls-files",
				"-z",
				"--cached",
				"--others",
				"--exclude-standard",
			],
			{ encoding: "utf8" },
			);
			return output.split("\0").filter(Boolean);
		} catch {
			return listPhysicalFiles();
		}
};

const listEnvironmentFiles = () => {
	try {
		const output = execFileSync(
			"git",
			[
				"-C",
				root,
				"ls-files",
				"-z",
				"--others",
				"--ignored",
				"--exclude-standard",
				"--",
				":(glob).env",
				":(glob).env.*",
				":(glob)**/.env",
				":(glob)**/.env.*",
			],
			{ encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
		);
		return output.split("\0").filter(Boolean);
	} catch {
		return listPhysicalFiles().filter((file) =>
			isEnvironmentFile(basename(file)),
		);
	}
};

const lineStarts = (text) => {
	const starts = [0];
	for (let index = 0; index < text.length; index += 1) {
		if (text.charCodeAt(index) === 10) starts.push(index + 1);
	}
	return starts;
};

const lineNumberAt = (starts, index) => {
	let low = 0;
	let high = starts.length - 1;
	while (low <= high) {
		const middle = Math.floor((low + high) / 2);
		if (starts[middle] <= index) low = middle + 1;
		else high = middle - 1;
	}
	return high + 1;
};

const collectMatches = (text, patterns, file, keyName) => {
	const matches = [];
	let starts;
	for (const definition of patterns) {
		definition.pattern.lastIndex = 0;
		for (const match of text.matchAll(definition.pattern)) {
			if (definition.include && !definition.include(match)) continue;
			starts ??= lineStarts(text);
			matches.push({
				[keyName]: definition[keyName],
				file,
				line: lineNumberAt(starts, match.index),
			});
		}
	}
	return matches;
};

const manifestDependencies = (fileName, text) => {
	if (fileName === "package.json" || fileName === "composer.json") {
		try {
			const manifest = JSON.parse(text);
			const sections =
				fileName === "package.json"
					? [
							"dependencies",
							"devDependencies",
							"peerDependencies",
							"optionalDependencies",
						]
					: ["require", "require-dev"];
			return sections.flatMap((section) =>
				Object.entries(manifest[section] ?? {}).map(([packageName, version]) => ({
					packageName,
					version,
					section,
				})),
			);
		} catch {
			return [];
		}
	}

	const tokens = new Set(
		text.match(/(?:@?[A-Za-z0-9][A-Za-z0-9._-]*)(?:\/[A-Za-z0-9][A-Za-z0-9._/-]*)?/g) ?? [],
	);
	return [...tokens].map((packageName) => ({
		packageName,
		version: null,
		section: "manifest",
	}));
};

const files = [
	...new Set([...listRepositoryFiles(), ...listEnvironmentFiles()]),
].filter(
	(file) =>
		!file
			.split(/[\\/]/)
			.some((segment) => ignoredDirectories.has(segment)),
);
const packageMatches = [];
const rendererMatches = [];
const providerReferences = [];
const sendCandidates = [];
const authEmailReferences = [];
const emailAdapterReferences = [];
const featureSignals = [];
const templateCandidates = [];
const environmentFiles = [];
const environmentVariables = new Set();
const configurationReferences = [];
const fileLineCounts = new Map();

for (const file of files) {
	const absolutePath = join(root, file);
	let stats;
	try {
		stats = statSync(absolutePath);
	} catch {
		continue;
	}
	if (!stats.isFile() || stats.size > 1_000_000) continue;

	const extension = extname(file).toLowerCase();
	const fileName = basename(file);
	const environmentFile = isEnvironmentFile(fileName);
	if (!environmentFile && !textExtensions.has(extension) && !manifestNames.has(fileName)) continue;

	let text;
	try {
		text = readFileSync(absolutePath, "utf8");
	} catch {
		continue;
	}
	fileLineCounts.set(
		file,
		text.length === 0
			? 0
			: text.split(/\r?\n/).length - (text.endsWith("\n") ? 1 : 0),
	);

	if (manifestNames.has(fileName)) {
		for (const { packageName, version, section } of manifestDependencies(
			fileName,
			text,
		)) {
			for (const definition of providerPackages) {
				if (definition.pattern.test(packageName)) {
					packageMatches.push({
						provider: definition.provider,
						package: packageName,
						version,
						section,
						file,
					});
				}
			}
			for (const definition of rendererPackages) {
				if (definition.pattern.test(packageName)) {
					rendererMatches.push({
						renderer: definition.renderer,
						package: packageName,
						version,
						section,
						file,
					});
				}
			}
		}
	}

	const isSourceFile = sourceExtensions.has(extension);
	const fileProviderReferences = isSourceFile
		? collectMatches(text, providerSourcePatterns, file, "provider")
		: [];
	const fileSendCandidates = isSourceFile
		? collectMatches(text, sendPatterns, file, "kind")
		: [];
	if (isSourceFile) {
		const callbackPath = isCallbackPath(file);
		const callbackPatterns = [
			{ kind: "provider callback", pattern: callbackSignalPattern },
			{
				kind: "provider callback",
				pattern: callbackRoutePattern,
				include: (match) => callbackPath || isCallbackPath(match[1]),
			},
		];
		if (callbackPath && nextApiFilePattern.test(file)) {
			callbackPatterns.push({ kind: "provider callback", pattern: nextApiHandlerPattern });
		}
		fileSendCandidates.push(...collectMatches(text, callbackPatterns, file, "kind"));
		if (fileProviderReferences.length > 0) {
			fileSendCandidates.push(...collectMatches(text, providerClientPatterns, file, "kind"));
		}
	}
	const fileAuthEmailReferences = isSourceFile
		? collectMatches(text, authEmailPatterns, file, "kind")
		: [];
	const fileEmailAdapterReferences = isSourceFile
		? collectMatches(text, emailAdapterPatterns, file, "kind")
		: [];
	providerReferences.push(...fileProviderReferences);
	sendCandidates.push(...fileSendCandidates);
	authEmailReferences.push(...fileAuthEmailReferences);
	emailAdapterReferences.push(...fileEmailAdapterReferences);
	if (environmentFile) environmentFiles.push(file);

	let hasProviderConfiguration = false;
	let starts;
	for (const match of text.matchAll(
		/\b(?:LOOPS|RESEND|POSTMARK|SENDGRID|MAILGUN|MAILERSEND|SPARKPOST|SMTP|AWS_SES|SES|EMAIL|MAIL)_[A-Z0-9_]+\b/g,
	)) {
		starts ??= lineStarts(text);
		environmentVariables.add(match[0]);
		configurationReferences.push({
			name: match[0],
			file,
			line: lineNumberAt(starts, match.index),
		});
		hasProviderConfiguration = true;
	}

	const lowerPath = file.toLowerCase();
	const isManifest = manifestNames.has(fileName);
	const reactEmail =
		!isManifest && /["']@react-email\/[^"']+["']/.test(text);
	const mjml =
		!isManifest &&
		(extension === ".mjml" || /["']mjml(?:-|["'])/.test(text));
	const htmlTemplate =
		extension === ".html" &&
		/(?:email|mail|template|notification)/i.test(lowerPath);
	if (reactEmail || mjml || htmlTemplate) {
		templateCandidates.push({
			file,
			format: reactEmail ? "React Email" : mjml ? "MJML" : "HTML",
			role: /(?:^|\/)(?:components?|partials?|shared)\//i.test(lowerPath)
				? "shared"
				: "template",
		});
	}

	const structuralEmailFile =
			fileProviderReferences.length > 0 ||
			fileAuthEmailReferences.length > 0 ||
			fileEmailAdapterReferences.length > 0 ||
			(hasProviderConfiguration &&
				(isSourceFile || environmentFile || isManifest)) ||
		reactEmail ||
		mjml ||
		htmlTemplate ||
		/(?:^|\/)(?:emails?|mailers?|notifications?)(?:\/|\.|$)/i.test(lowerPath);
	if (structuralEmailFile || fileSendCandidates.length > 0) {
		const fileFeatureSignals = collectMatches(
			text,
			featurePatterns,
			file,
			"feature",
		);
		featureSignals.push(
			...fileFeatureSignals.filter(
				(signal) =>
					structuralEmailFile ||
					fileSendCandidates.some(
						(send) => Math.abs(send.line - signal.line) <= 50,
					),
			),
		);
	}
}

const dedupe = (items, keys) => {
	const seen = new Set();
	return items.filter((item) => {
		const key = keys.map((name) => item[name]).join("\0");
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
};

const dedupedProviderReferences = dedupe(providerReferences, [
	"provider",
	"file",
	"line",
]);
const dedupedSendCandidates = dedupe(sendCandidates, ["kind", "file", "line"]);
const dedupedAuthEmailReferences = dedupe(authEmailReferences, [
	"kind",
	"file",
	"line",
]);
const dedupedEmailAdapterReferences = dedupe(emailAdapterReferences, [
	"kind",
	"file",
	"line",
]);
const dedupedConfigurationReferences = dedupe(configurationReferences, [
	"name",
	"file",
	"line",
]);
const candidateRoles = new Map();
const addCandidateRole = (file, role) => {
	const roles = candidateRoles.get(file) ?? new Set();
	roles.add(role);
	candidateRoles.set(file, roles);
};

for (const item of packageMatches) addCandidateRole(item.file, "provider dependency");
for (const item of rendererMatches) addCandidateRole(item.file, "renderer dependency");
for (const item of dedupedProviderReferences)
	addCandidateRole(item.file, "provider integration");
for (const item of dedupedSendCandidates)
	addCandidateRole(item.file, "send call");
for (const item of dedupedAuthEmailReferences)
	addCandidateRole(item.file, "auth email");
for (const item of dedupedEmailAdapterReferences)
	addCandidateRole(item.file, "email adapter");
for (const item of templateCandidates) addCandidateRole(item.file, item.role);
for (const item of dedupedConfigurationReferences)
	addCandidateRole(item.file, "configuration");
for (const file of environmentFiles)
	addCandidateRole(file, "environment configuration");

const candidateFiles = [...candidateRoles.entries()]
	.map(([file, roles]) => ({
		file,
		lines: fileLineCounts.get(file) ?? null,
		roles: [...roles].sort(),
	}))
	.sort((a, b) => a.file.localeCompare(b.file));

const warnings = [];
if (candidateFiles.length === 0) {
	warnings.push(
		"No email candidates were found; verify discovery manually before concluding that the repository has no email surface.",
	);
}
if (
	(packageMatches.length > 0 || dedupedProviderReferences.length > 0) &&
	dedupedSendCandidates.length === 0
) {
	warnings.push(
		"Email-provider code was found without a send call; trace framework, adapter, and configuration entry points manually.",
	);
}
if (
	dedupedAuthEmailReferences.length > 0 &&
	!dedupedAuthEmailReferences.some((auth) =>
		dedupedSendCandidates.some((send) => send.file === auth.file),
	)
) {
	warnings.push(
		"Auth-email configuration was found without its delivery call; trace the framework-managed sender manually.",
	);
}
if (dedupedEmailAdapterReferences.length > 0) {
	warnings.push(
		"A framework email adapter was found; trace its managed auth content and production provider configuration manually.",
	);
}

let git = null;
try {
	git = {
		head: runGit(["rev-parse", "HEAD"]),
		branch: runGit(["branch", "--show-current"]) || null,
		dirty: runGit(["status", "--porcelain"]).length > 0,
	};
} catch {
	git = null;
}

const result = {
	schemaVersion: 4,
	root,
	git,
	counts: {
		repositoryFiles: files.length,
		providerPackages: packageMatches.length,
		rendererPackages: rendererMatches.length,
		providerReferenceLocations: dedupedProviderReferences.length,
		sendCandidates: dedupedSendCandidates.length,
		authEmailReferences: dedupedAuthEmailReferences.length,
		emailAdapterReferences: dedupedEmailAdapterReferences.length,
		templateCandidates: templateCandidates.length,
		environmentFiles: environmentFiles.length,
		environmentVariables: environmentVariables.size,
		candidateFiles: candidateFiles.length,
	},
	providerPackages: packageMatches,
	rendererPackages: rendererMatches,
	providerReferences: dedupedProviderReferences,
	sendCandidates: dedupedSendCandidates,
	authEmailReferences: dedupedAuthEmailReferences,
	emailAdapterReferences: dedupedEmailAdapterReferences,
	templateCandidates,
	environmentFiles: [...new Set(environmentFiles)].sort(),
	environmentVariables: [...environmentVariables].sort(),
	configurationReferences: dedupedConfigurationReferences,
	featureSignals: dedupe(featureSignals, ["feature", "file", "line"]),
	candidateFiles,
	warnings,
};

process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
