import { generateObject } from 'ai';
import { ExamAI, toExam } from '../schema';
import { figureGuide } from '../figures/meta';
import { PROVIDERS, type ProviderId } from './providers';

const SYSTEM = () => `You transcribe photos of Arabic school math exams into structured JSON.
Rules:
- Keep Arabic text exactly as written (fix only obvious handwriting ambiguity). Do not solve anything.
- Every math expression becomes LaTeX, French notation: decimal comma as {,} (0{,}0075), \\times, \\div, \\dfrac for fractions.
- Inline math inside Arabic sentences goes between $...$ . Standalone formulas become "equation" blocks.
- One section per exercise/situation; title includes the points if written (e.g. "التمرين الأول - 06 نقاط").
- A geometric figure becomes a "figure" block: pick the closest template id and fill points/labels in the template's order ("" for anything not written in the image):\n${figureGuide()}
- Years: write them in normal order (2025/2026), not mirrored.
- Header fields: school, directorate (wilaya), level, duration, day, year, calculatorAllowed. Titles never include the points: put the number in "points" (0 if absent).
- Tables become "table" blocks: real rows/cells. A merged cell appears once with colspan/rowspan and the cells it covers are omitted (HTML semantics). header=true for header cells. Math in cells goes between $...$. widths=[] and bordered=true unless the table has no borders.
- Several images are consecutive pages of the SAME exam, in order: merge them into one exam (one header, no duplicates).
- Teacher name to subtitle/footerRight, "بالتوفيق" to footerLeft.
- Use empty strings when something is absent.`;

export async function extractExam(provider: ProviderId, images: string[]) {
  const { object } = await generateObject({
    model: PROVIDERS[provider].model(),
    schema: ExamAI,
    system: SYSTEM(),
    maxRetries: 1,
    messages: [{ role: 'user', content: [
      { type: 'text', text: `Transcribe this exam into the schema (${images.length} image(s)).` },
      ...images.map((image) => ({ type: 'image' as const, image })),
    ] }],
  });
  return toExam(object);
}
