import readline from "node:readline/promises";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const token = (await rl.question("Paste latest JWT locally: ")).trim();
rl.close();

const payload = JSON.parse(
  Buffer.from(token.split(".")[1], "base64url").toString()
);

console.log("Issuer:", payload.iss);
console.log("Video grant:", JSON.stringify(payload.video, null, 2));