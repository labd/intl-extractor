#!/usr/bin/env node
import type { SubscribeCallback } from "@parcel/watcher";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { processFiles } from "../main";

// Setup yargs to use the command modules from the commands directory

async function main() {
	yargs(hideBin(process.argv))
		.usage("$0 --input <path> [--input <path> ...] --output <json file>")
		.options({
			input: {
				type: "string",
				array: true,
				requiresArg: true,
				alias: "i",
				describe: "Source directory to process (repeatable)",
			},
			output: {
				type: "string",
				alias: "o",
				describe: "Output file",
				demandOption: true,
			},
			watch: {
				type: "boolean",
				alias: "w",
				describe: "Watch for changes and rerun the process",
				default: false,
			},
		})
		.command(
			"$0",
			"Default command",
			(yargs) => {
				// This makes it hard to show our error message and the stacktrace next to eachother
				yargs.showHelpOnFail(false);
			},
			async (argv) => {
				const inputs = argv.input;
				if (!inputs?.length) {
					throw new Error("Input directory is required");
				}

				await processFiles(inputs, argv.output);

				if (argv.watch) {
					console.info("Watching for changes...");
					const watcher = await import("@parcel/watcher");

					if (!watcher) {
						throw new Error(
							"Watcher not found, please install @parcel/watcher",
						);
					}

					// Rebuild all inputs together and serialize writes to the shared output.
					let pending = Promise.resolve();
					const refresh: SubscribeCallback = (err, events) => {
						if (err) throw err;
						// A negative ignore glob also excludes the directories containing sources.
						if (!events.some(({ path }) => /\.tsx?$/.test(path))) return;
						pending = pending
							.then(() => processFiles(inputs, argv.output))
							.catch((error) => console.error(error));
					};

					for (const input of new Set(inputs)) {
						await watcher.subscribe(input, refresh);
					}
				}
			},
		)
		.help()
		.alias("help", "h")
		.parse();
}

// Run the application
main().catch((err) => {
	console.error(err);
	process.exit(1);
});
