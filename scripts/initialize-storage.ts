import { initializeStorage } from "../src/server/storage/service";

await initializeStorage();
console.log("Local storage directories are ready.");
