/* Luma as the face of an assistant: her state is what the assistant is doing, and her mouth follows the text as it
   arrives. The assistant is a pretend one (ask): put yours in its place. */
import type { ElementOf } from '@barymont/pet-engine';
import { Luma } from '../luma/luma';

const luma = document.querySelector<ElementOf<typeof Luma>>(Luma.tag)!;
const form = document.querySelector('form')!;
const question = document.querySelector('input')!;
const answer = document.querySelector('#answer')!;

/** What an assistant does: looks for something, and then answers piece by piece. */
async function* ask(text: string): AsyncGenerator<string> {
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  await wait(2500);
  if (/error/i.test(text)) throw new Error('The archive is closed.');
  const reply = `I have looked for “${text}” in the archive. There are three folders about it, and the newest one is from this week.`;
  for (const word of reply.split(/(?<= )/)) {
    yield word;
    await wait(90);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = question.value.trim();
  if (!text) return;
  question.value = '';
  answer.textContent = '';
  luma.state('searching');
  luma.busy(true); // meanwhile, it neither falls asleep nor listens to what is being typed
  try {
    for await (const piece of ask(text)) {
      if (luma.current !== 'answering') luma.state('answering');
      answer.append(piece);
      luma.speak(piece);
    }
    luma.state('done'); // it goes back to idle by itself
  } catch (error) {
    answer.textContent = (error as Error).message;
    luma.state('error');
  } finally {
    luma.busy(false);
  }
});
