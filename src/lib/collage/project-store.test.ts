import { describe, expect, it } from "vitest";
import { DEFAULT_COLLAGE_CONFIG } from "./config";
import {
  normalizeConfig,
  projectFromJson,
  projectToJson,
  type CollageProject,
} from "./project-store";

describe("project store serialization", () => {
  it("normalizes stored configs and rejects invalid field types", () => {
    const config = normalizeConfig({
      widthPx: "huge",
      spacing: 15,
      outputFormat: "bmp",
      transparentBackground: true,
      exportFilename: "  my/trip?.png ",
      textOverlays: "nope",
    });
    expect(config.widthPx).toBe(DEFAULT_COLLAGE_CONFIG.widthPx);
    expect(config.spacing).toBe(15);
    expect(config.outputFormat).toBe(DEFAULT_COLLAGE_CONFIG.outputFormat);
    expect(config.transparentBackground).toBe(true);
    expect(config.exportFilename).toBe("my-trip-");
    expect(config.textOverlays).toEqual([]);
  });

  it("round-trips a project through portable JSON", async () => {
    const project: CollageProject = {
      version: 1,
      savedAt: 123,
      config: {
        ...DEFAULT_COLLAGE_CONFIG,
        spacing: 22,
        outputFormat: "webp",
        exportFilename: "trip",
      },
      images: [
        {
          id: "img-1",
          name: "photo.png",
          type: "image/png",
          lastModified: 456,
          blob: new Blob(["fake-image-bytes"], { type: "image/png" }),
          rotation: 90,
          crop: { zoom: 1.5, centerX: 0.4, centerY: 0.6 },
          caption: "Beach",
        },
      ],
    };
    const json = await projectToJson(project);
    const parsed = await projectFromJson(json);
    expect(parsed.config.spacing).toBe(22);
    expect(parsed.config.outputFormat).toBe("webp");
    expect(parsed.images).toHaveLength(1);
    expect(parsed.images[0]!.id).toBe("img-1");
    expect(parsed.images[0]!.rotation).toBe(90);
    expect(parsed.images[0]!.caption).toBe("Beach");
    expect(await parsed.images[0]!.blob.text()).toBe("fake-image-bytes");
  });

  it("rejects invalid project files", async () => {
    await expect(projectFromJson("not json")).rejects.toThrow(/valid/i);
    await expect(projectFromJson('{"version":2,"images":[]}')).rejects.toThrow(
      /version/i,
    );
    await expect(
      projectFromJson('{"version":1,"images":[{"data":123}]}'),
    ).rejects.toThrow(/invalid/i);
  });
});
