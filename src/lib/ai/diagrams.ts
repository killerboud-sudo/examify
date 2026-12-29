import { generateObject, generateText } from 'ai';
import { z } from 'zod';
import { PROVIDERS } from './providers';
import { sanitizeSvg, svgToDataUrl } from '../svg';

export const BoundingBoxSchema = z.object({
  ymin: z.number().min(0).max(1000).describe('Top edge normalized 0-1000'),
  xmin: z.number().min(0).max(1000).describe('Left edge normalized 0-1000'),
  ymax: z.number().min(0).max(1000).describe('Bottom edge normalized 0-1000'),
  xmax: z.number().min(0).max(1000).describe('Right edge normalized 0-1000'),
});

export const DetectedDiagramSchema = z.object({
  id: z.string().describe('Short unique id such as diag-1'),
  title: z.string().describe('Concise Arabic title of the diagram, e.g. "مثلث قائم ABC" or "معلم متعامد ومتجانس"'),
  box: BoundingBoxSchema,
  description: z.string().describe('Detailed description of the diagram layout, relative orientation, and proportions'),
  vertices: z.array(z.object({
    label: z.string().describe('Point letter such as A, B, O, or empty string if unlabeled'),
    x: z.number().min(0).max(100).describe('Relative horizontal position inside the diagram (0=left, 100=right)'),
    y: z.number().min(0).max(100).describe('Relative vertical position inside the diagram (0=top, 100=bottom)'),
  })),
  lines: z.array(z.object({
    from: z.string().describe('Starting point or location'),
    to: z.string().describe('Ending point or location'),
    style: z.enum(['solid', 'dashed', 'dotted']),
    label: z.string().describe('Length, equation, or mark written along the segment; empty string if none'),
  })),
  circles: z.array(z.object({
    center: z.string().describe('Center point label or description'),
    radius: z.string().describe('Radius label/value or relative size description'),
    label: z.string().describe('Circle name like (C) or empty string'),
  })),
  angles: z.array(z.object({
    vertex: z.string().describe('Vertex letter or angle name, e.g. ABC'),
    label: z.string().describe('Degree measure or symbol, e.g. 60°, α, or empty string'),
    isRightAngle: z.boolean().describe('True if marked with a right-angle square symbol'),
    mark: z.string().describe('Visual mark description: single arc, double arc, square, none'),
  })),
  labels: z.array(z.object({
    text: z.string().describe('Exact text, number, unit, or tick mark label on the diagram'),
    location: z.string().describe('Where this label appears relative to the shape'),
  })),
});

export const DiagramListSchema = z.object({
  diagrams: z.array(DetectedDiagramSchema),
});

export type BoundingBox = z.infer<typeof BoundingBoxSchema>;
export type DetectedDiagram = z.infer<typeof DetectedDiagramSchema>;

const DETECT_SYSTEM = `You are a precision geometry & math diagram detector for Arabic school exam photos.
Find every distinct geometric figure, graph, coordinate system, number line, tree diagram, or schematic drawing in the image.
Ignore plain text paragraphs and simple bordered text tables (unless a table is drawn as a graphical chart).
For each detected diagram:
- Return its exact normalized bounding box [ymin, xmin, ymax, xmax] on a 0..1000 scale, including all outer point letters and dimension labels with a slight margin.
- Provide a thorough, accurate structured description of ALL vertices (with 0..100 relative x,y coordinates), lines/segments (solid/dashed/dotted + labels), circles/arcs, angles (marking right angles accurately), and extra labels/tick marks/units.
- Keep exact mathematical labels and Arabic titles.`;

const REDRAW_SYSTEM = `You are an expert technical illustrator specializing in clean, publication-grade mathematical & geometric SVG diagrams for school exams.
Given a cropped photo of a diagram and its structured geometric description, output ONLY a single standalone, clean <svg>...</svg> element (no markdown fences, no commentary).

SVG Quality Rules:
1. Include xmlns="http://www.w3.org/2000/svg" and an appropriate viewBox (e.g. viewBox="0 0 420 320") with generous padding so NO label is clipped.
2. White-paper friendly, crisp black ink (#111827) strokes (stroke-width 2 for main edges, 1.5 for construction/axes/arcs, stroke-dasharray="6,5" for hidden/dashed lines).
3. Use stroke-linecap="round" and stroke-linejoin="round". Fill shapes with "none" unless shaded in the original (use light #e2e8f0 or subtle diagonal hatch if shaded).
4. Draw exact geometric symbols where present: right-angle squares, angle arcs, equal-length tick marks, parallel arrows, coordinate arrowheads, and grid ticks.
5. Render all vertex letters, numbers, and units cleanly using system-ui, "Segoe UI", Arial, sans-serif (font-size 16–18px, bold for vertices, italic for lengths/variables if appropriate). Give labels a tiny white halo (paint-order="stroke" stroke="#ffffff" stroke-width="4") if near a line so they never clash with edges.
6. Match the exact proportions, orientation, and French decimal comma notation (e.g. 4,5 cm) shown in the original diagram.
7. Output ONLY valid SVG markup: NO <script>, NO <foreignObject>, NO external images/fonts/URLs.`;

export async function detectDiagrams(image: string): Promise<DetectedDiagram[]> {
  const { object } = await generateObject({
    model: PROVIDERS['gemini-helium'].model(),
    schema: DiagramListSchema,
    system: DETECT_SYSTEM,
    maxRetries: 1,
    messages: [{
      role: 'user',
      content: [
        { type: 'text', text: 'Detect every geometry figure and diagram in this exam photo and return their bounding boxes and full structured descriptions.' },
        { type: 'image', image },
      ],
    }],
  });
  return object.diagrams;
}

export async function redrawDiagramSvg(image: string, diagram: DetectedDiagram): Promise<{ svg: string; dataUrl: string }> {
  const { text } = await generateText({
    model: PROVIDERS['gemini-helium'].model(),
    system: REDRAW_SYSTEM,
    maxRetries: 1,
    messages: [{
      role: 'user',
      content: [
        {
          type: 'text',
          text: `Redraw this exact diagram cleanly as standalone SVG.\nStructured description:\n${JSON.stringify(diagram, null, 2)}`,
        },
        { type: 'image', image },
      ],
    }],
  });
  const svg = sanitizeSvg(text);
  return { svg, dataUrl: svgToDataUrl(svg) };
}
