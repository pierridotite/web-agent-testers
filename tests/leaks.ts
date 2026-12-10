// Looks for a secret in what wat wrote: in any file, as bytes, and on the screenshots, where
// Playwright draws a mask as a box of #FF00FF, a colour the demo shop never uses.
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

/** Every form a value could be written in: as typed, in capitals, and as in an address. */
export function forms(value: string): string[] {
  const encoded = encodeURIComponent(value);
  return [value, value.toUpperCase(), encoded, encoded.replace(/%20/g, "+")];
}

/** The files under a folder, in its subfolders too; links are not followed. */
export function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    const stat = lstatSync(path);
    return stat.isDirectory() ? filesUnder(path) : stat.isFile() ? [path] : [];
  });
}

/** How many pixels of each screenshot have the mask's colour, and whether given points have it. */
export async function maskColour(files: string[], points: { x: number; y: number }[] = []): Promise<{ count: number; at: boolean[] }[]> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const out = [];
    for (const file of files) {
      out.push(
        await page.evaluate(
          async ({ png, points }) => {
            const image = new Image();
            image.src = `data:image/png;base64,${png}`;
            await image.decode();
            const canvas = document.createElement("canvas");
            canvas.width = image.width;
            canvas.height = image.height;
            const context = canvas.getContext("2d") as CanvasRenderingContext2D;
            context.drawImage(image, 0, 0);
            const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
            const pink = (i: number): boolean => (data[i] as number) > 240 && (data[i + 1] as number) < 20 && (data[i + 2] as number) > 240;
            let count = 0;
            for (let i = 0; i < data.length; i += 4) if (pink(i)) count++;
            return { count, at: points.map((p) => pink((Math.round(p.y) * canvas.width + Math.round(p.x)) * 4)) };
          },
          { png: readFileSync(file).toString("base64"), points },
        ),
      );
    }
    return out;
  } finally {
    await browser.close();
  }
}
