import { chromium } from "playwright-core";
import { servers } from "./model.ts";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage();
  await page.goto("http://localhost:3000/n.svg");
  const results = await page.evaluate(async (endpoints) => {
    const source = await (await fetch("/worker.js")).text();
    const worker = new Worker(
      URL.createObjectURL(
        new Blob(
          [
            source,
            `
onmessage=async e=>{
for(const url of e.data){
server=url;
try{
await request(0,null);
await request(1048576,null,9000,()=>{});
await request(32768,new Uint8Array(32768),9000,()=>{});
postMessage([url,"OK"])
}catch(e){postMessage([url,e.message])}
}
}`,
          ],
          { type: "text/javascript" },
        ),
      ),
    );
    return new Promise((resolve) => {
      const results = [];
      worker.onmessage = (e) => {
        results.push(e.data);
        if (results.length === endpoints.length) resolve(results);
      };
      worker.postMessage(endpoints);
    });
  }, servers.slice(2));
  console.log(results);
  if (results.some(([, status]) => status !== "OK")) process.exitCode = 1;
} finally {
  await browser.close();
}
