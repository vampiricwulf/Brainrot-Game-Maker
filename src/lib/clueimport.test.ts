import { describe, expect, it } from 'vitest';
import { applyPlan, cluesFromTable, isWholeSheet, parseTable, parseValue, pasteColumn, planImport, tableSeparator } from './clueimport';
import { isJustSlides, newRound, setSlideText, slideText } from './model';
import { setClueType } from './ops';

const q = (r: ReturnType<typeof newRound>, c: number, row: number) => slideText(r.categories[c].clues[row].questionSlide);
const a = (r: ReturnType<typeof newRound>, c: number, row: number) => slideText(r.categories[c].clues[row].answerSlide);

describe('clue import: reading tables', () => {
  it('reads CSV with quotes and a header in any order', () => {
    const rows = parseTable('Answer,Question,Category,Value\n"Paris","Capital of France, obviously",Geo,$200\n"He said ""hi""",Greeting?,Words,400\n');
    expect(rows[1]).toEqual(['Paris', 'Capital of France, obviously', 'Geo', '$200']);
    const clues = cluesFromTable(rows);
    expect(clues).toEqual([
      { category: 'Geo', value: 200, question: 'Capital of France, obviously', answer: 'Paris' },
      { category: 'Words', value: 400, question: 'Greeting?', answer: 'He said "hi"' },
    ]);
  });

  it('reads headers as sheets word them, and a first clue with such a word in it is still a clue', () => {
    const pick = (text: string) => cluesFromTable(parseTable(text)).map((c) => [c.category, c.value, c.question, c.answer]);
    expect(pick('Category\tPoint Value\tClue\tCorrect Response\nGeo\t200\tCapital of France\tParis')).toEqual([['Geo', 200, 'Capital of France', 'Paris']]);
    expect(pick('Category Name,Value,Clue Text,Correct Answer\nGeo,200,Capital of France,Paris')).toEqual([['Geo', 200, 'Capital of France', 'Paris']]);
    expect(pick('Topic;Dollar Amount;Question Text;Right Answer\nGeo;400;Capital of Spain;Madrid')).toEqual([['Geo', 400, 'Capital of Spain', 'Madrid']]);
    expect(pick('Science\t200\tIts answer is a question\tYes')).toEqual([['Science', 200, 'Its answer is a question', 'Yes']]);
  });

  it('reads a block pasted from a spreadsheet (tabs, no header)', () => {
    const clues = cluesFromTable(parseTable('Memes\t100\tDoge breed?\tShiba Inu\nMemes\t200\tRick?\tAstley\r\n'));
    expect(clues.map((c) => [c.category, c.value, c.question, c.answer])).toEqual([
      ['Memes', 100, 'Doge breed?', 'Shiba Inu'],
      ['Memes', 200, 'Rick?', 'Astley'],
    ]);
  });

  it('reads a CSV with semicolons (Excel where the decimal mark is a comma)', () => {
    const text = 'Category;Value;Question;Answer\nGeo;1,000;"Capital of France; obviously";Paris\nWords;400;Greeting?;Hi, you\n';
    expect(tableSeparator(text)).toBe(';');
    expect(cluesFromTable(parseTable(text))).toEqual([
      { category: 'Geo', value: 1000, question: 'Capital of France; obviously', answer: 'Paris' },
      { category: 'Words', value: 400, question: 'Greeting?', answer: 'Hi, you' },
    ]);
    // Commas still win where there are more of them, and tabs over both.
    expect(tableSeparator('a,b;c,d\n')).toBe(',');
    expect(tableSeparator('"x;y;z",b,c\n')).toBe(',');
    expect(tableSeparator('a;b;c\td\n')).toBe('\t');
  });

  it('reads values written with symbols and separators', () => {
    expect([parseValue('$1,000'), parseValue('400 pts'), parseValue('−200'), parseValue('abc'), parseValue('')]).toEqual([1000, 400, -200, null, null]);
    // A dot before three digits is a thousands mark (where a comma is the decimal mark); a currency sign can come after.
    expect([parseValue('1.000'), parseValue('12.500'), parseValue('2.5'), parseValue('200 €'), parseValue('1.000 €')]).toEqual([1000, 12500, 2.5, 200, 1000]);
    // A comma as the decimal mark (a sheet's currency format there), spaces (a no-break one too) as thousands marks.
    expect(['200,00 €', '1.000,00 €', '1 000,00 €', '1\u00a0000,00 €', '1\u202f000,00 €', '200,00', '-200,5', '$1,000.00', '1,000'].map(parseValue)).toEqual([
      200, 1000, 1000, 1000, 1000, 200, -200.5, 1000, 1000,
    ]);
  });
});

describe('clue import: onto a board', () => {
  const table = 'category,value,question,answer\nGeo,200,G1,g1\nGeo,400,G2,g2\nFood,200,F1,f1';

  it('fills empty tiles, by category name, keeping what is there', () => {
    const round = newRound('R', 3);
    round.categories[1].title = 'Food';
    setSlideText(round.categories[1].clues[0].questionSlide, 'Mine');
    const plan = planImport(round, cluesFromTable(parseTable(table)), 'fill');
    expect(q(round, 0, 0)).toBe('');
    applyPlan(round, plan);
    expect([round.categories[0].title, q(round, 0, 0), a(round, 0, 1)]).toEqual(['Geo', 'G1', 'g2']);
    // Food's first tile was taken: the clue goes on the next empty one.
    expect([q(round, 1, 0), q(round, 1, 1)]).toEqual(['Mine', 'F1']);
    // A value that's the row's own isn't stored on the clue; one that differs is.
    expect(round.categories[0].clues[0].value).toBeNull();
    expect(round.categories[1].clues[1].value).toBe(200);
    expect([plan.placed, plan.left]).toEqual([3, 0]);
  });

  it('leaves wheel and dice tiles alone when filling, and makes a replaced one a question tile', () => {
    const round = newRound('R', 3);
    round.categories[0].title = 'Geo';
    Object.assign(round.categories[0].clues[0], { type: 'wheel', wheelId: 'w1' });
    const plan = planImport(round, cluesFromTable(parseTable(table)), 'fill');
    const geo = plan.round.categories[0].clues;
    // (Its $200 row isn't free: G2 keeps its own row, and G1 goes on the next free one.)
    expect([geo[0].type, slideText(geo[0].questionSlide), slideText(geo[1].questionSlide), slideText(geo[2].questionSlide), plan.placed]).toEqual([
      'wheel',
      '',
      'G2',
      'G1',
      3,
    ]);
    const replaced = planImport(round, cluesFromTable(parseTable(table)), 'replace').round.categories[0].clues[0];
    expect([replaced.type, replaced.wheelId, slideText(replaced.questionSlide)]).toEqual(['standard', undefined, 'G1']);
  });

  it('leaves a 💰 Everyone wagers tile one when filling, and makes a replaced one a question tile', () => {
    const round = newRound('R', 2);
    round.categories[0].title = 'Games';
    round.categories[0].clues[0].wager = true;
    const table = 'Games\t200\tG1\tA1';
    const first = (mode: 'fill' | 'replace') => planImport(round, cluesFromTable(parseTable(table)), mode).round.categories[0].clues[0];
    const filled = first('fill');
    expect([filled.wager, slideText(filled.questionSlide)]).toEqual([true, 'G1']);
    const replaced = first('replace');
    expect(['wager' in replaced, slideText(replaced.questionSlide)]).toEqual([false, 'G1']);
  });

  it('makes a 📽️ Just slides tile Standard when the clue has an answer, and leaves it one when it has none', () => {
    const first = (line: string) => {
      const round = newRound('R', 2);
      round.categories[0].title = 'Games';
      round.categories[0].clues[0].noAnswer = true;
      return planImport(round, cluesFromTable(parseTable(`category,value,question,answer\n${line}`)), 'fill').round.categories[0].clues[0];
    };
    const asked = first('Games,200,G1,A1');
    expect(['noAnswer' in asked, isJustSlides(asked), slideText(asked.answerSlide)]).toEqual([false, false, 'A1']);
    const slides = first('Games,200,G1,');
    expect([isJustSlides(slides), slideText(slides.questionSlide)]).toEqual([true, 'G1']);
  });

  it('makes every 📽️ Just slides tile a plain clue again when it replaces the board, with no answer or no clue for it too', () => {
    const round = newRound('R', 2);
    for (const cat of round.categories) for (const clue of cat.clues) clue.noAnswer = true;
    // (Geo's first clue has no answer, and Food has none for the second row.)
    const clues = cluesFromTable(parseTable('category,value,question,answer\nGeo,200,G1,\nGeo,400,G2,A2\nFood,200,F1,B1'));
    const plan = planImport(round, clues, 'replace').round;
    expect(plan.categories.map((c) => c.clues.map((cl) => [slideText(cl.questionSlide), 'noAnswer' in cl]))).toEqual([
      [
        ['G1', false],
        ['G2', false],
      ],
      [
        ['F1', false],
        ['', false],
      ],
    ]);
  });

  it('replaces the board with the imported categories and rows', () => {
    const round = newRound('R', 6);
    const id = round.categories[0].id;
    const plan = planImport(round, cluesFromTable(parseTable(table)), 'replace');
    applyPlan(round, plan);
    expect(round.categories.map((c) => c.title)).toEqual(['Geo', 'Food']);
    expect(round.categories[0].id).toBe(id);
    expect(round.values).toEqual([200, 400]);
    expect([q(round, 1, 0), q(round, 1, 1)]).toEqual(['F1', '']);
  });

  it('puts a clue on the row of its value', () => {
    const round = newRound('R', 2, [200, 400, 600]);
    const clues = cluesFromTable(parseTable('Memes,600,Late,l\nMemes,,First free,f'));
    applyPlan(round, planImport(round, clues, 'fill'));
    expect([q(round, 0, 0), q(round, 0, 1), q(round, 0, 2)]).toEqual(['First free', '', 'Late']);
    // Replacing: the rows are the values given (every clue has one).
    const r2 = newRound('R', 2);
    applyPlan(r2, planImport(r2, cluesFromTable(parseTable('A,100,a1,x\nA,300,a3,x\nB,200,b2,x')), 'replace'));
    expect(r2.values).toEqual([100, 200, 300]);
    expect([q(r2, 0, 2), q(r2, 1, 1), q(r2, 1, 0)]).toEqual(['a3', 'b2', '']);
  });

  it('filling: a sheet whose values aren’t the rows’ keeps each column in value order', () => {
    const sheet = ['Science', 'History', 'Sports'].flatMap((c) => [500, 100, 200, 300, 400].map((v) => `${c},${v},${c} ${v},a`)).join('\n');
    // A board with nothing on it: its rows take the sheet's values.
    const blank = newRound('R', 6);
    applyPlan(blank, planImport(blank, cluesFromTable(parseTable(sheet)), 'fill'));
    expect(blank.values).toEqual([100, 200, 300, 400, 500]);
    for (const c of [0, 1, 2]) expect([0, 1, 2, 3, 4].map((r) => q(blank, c, r).split(' ')[1])).toEqual(['100', '200', '300', '400', '500']);
    expect(blank.categories[0].clues.every((cl) => cl.value === null)).toBe(true);
    // Something on the board already: its rows stay, and the clues go top down, in value order, with their own values.
    const used = newRound('R', 6);
    setSlideText(used.categories[5].clues[0].questionSlide, 'Mine');
    applyPlan(used, planImport(used, cluesFromTable(parseTable(sheet)), 'fill'));
    expect(used.values).toEqual([200, 400, 600, 800, 1000]);
    expect([0, 1, 2, 3, 4].map((r) => used.categories[1].clues[r].value)).toEqual([100, 200, 300, 400, 500]);
    expect(q(used, 1, 1)).toBe('History 200');
    // The sheet's values are the rows': one tile written by hand leaves the others on their own rows, and its clue left out.
    const mine = newRound('R', 6);
    mine.categories[0].title = 'Science';
    setSlideText(mine.categories[0].clues[0].questionSlide, 'Mine');
    const own = [200, 400, 600, 800, 1000].map((v) => `Science,${v},q${v},a`).join('\n');
    const plan = planImport(mine, cluesFromTable(parseTable(own)), 'fill');
    applyPlan(mine, plan);
    expect([0, 1, 2, 3, 4].map((r) => q(mine, 0, r))).toEqual(['Mine', 'q400', 'q600', 'q800', 'q1000']);
    expect([mine.categories[0].clues.every((cl) => cl.value === null), plan.left]).toEqual([true, 1]);
    // Fewer values than rows: the rows stay as they are.
    const two = newRound('R', 2);
    applyPlan(two, planImport(two, cluesFromTable(parseTable('A,100,a1,x\nA,300,a3,x')), 'fill'));
    expect([two.values.length, q(two, 0, 0), q(two, 0, 1)]).toEqual([5, 'a1', 'a3']);
  });

  it('adds categories up to 10 and counts what found no room', () => {
    const round = newRound('R', 1, [100]);
    const rows = Array.from({ length: 12 }, (_, i) => `C${i},100,Q${i},A${i}`).join('\n');
    const plan = planImport(round, cluesFromTable(parseTable(rows)), 'fill');
    expect(plan.round.categories).toHaveLength(10);
    expect([plan.placed, plan.left]).toEqual([10, 2]);
  });

  it('fills a column from lines pasted on its name (a first line alone is the name)', () => {
    const round = newRound('R', 2);
    expect(pasteColumn(round, 1, 'Just a name')).toBeNull();
    const r = pasteColumn(round, 1, 'Cats\nQ1\tA1\nQ2\tA2\n');
    expect(r).toEqual({ placed: 2, left: 0 });
    expect([round.categories[1].title, q(round, 1, 0), a(round, 1, 1)]).toEqual(['Cats', 'Q1', 'A2']);
    const many = Array.from({ length: 7 }, (_, i) => `${(i + 1) * 100}\tQ${i}\tA${i}`).join('\n');
    expect(pasteColumn(round, 0, many)).toEqual({ placed: 5, left: 2 });
    expect(round.categories[0].clues[0].value).toBe(100);
  });
});

describe('clue import: a sheet pasted on a category’s name', () => {
  it('is a whole sheet when it has several categories (with a header or without); one category’s column is not', () => {
    expect(isWholeSheet('Memes\t200\tQ1\tA1\nMemes\t400\tQ2\tA2\nMovies\t200\tBig ship\tTitanic')).toBe(true);
    expect(isWholeSheet('Category\tValue\tQuestion\tAnswer\nMemes\t200\tQ1\tA1\nMovies\t200\tQ2\tA2')).toBe(true);
    expect(isWholeSheet('Snacks\nCrunchy potato slices\tChips\nCheesy triangles\tNachos\n')).toBe(false);
    expect(isWholeSheet('Memes\t200\tQ1\tA1\n\t400\tQ2\tA2')).toBe(false);
    expect(isWholeSheet('What is 2+2?\nWho wrote Hamlet?\nThe capital of France?')).toBe(false);
  });
});

describe('clue import: review fixes', () => {
  it('a plain column pasted on a category (no tabs): each line is one whole question, commas and all', () => {
    const r = newRound('R', 2, [200, 400, 600]);
    pasteColumn(r, 0, 'This city, the capital of France, has the Eiffel Tower\nWhat is 2+2?\nWho wrote Hamlet, the play?');
    expect([q(r, 0, 0), q(r, 0, 2)]).toEqual(['This city, the capital of France, has the Eiffel Tower', 'Who wrote Hamlet, the play?']);
    expect(a(r, 0, 0)).toBe('');
  });

  it('replacing the board: a category renamed loses the old one’s picture, and tiles are plain clues again', () => {
    const r = newRound('R', 2, [200]);
    r.categories[0].image = 'img';
    Object.assign(r.categories[0].clues[0], {
      type: 'wheel',
      wheelId: 'w',
      everyone: true,
      timerSeconds: 9,
      choices: [
        { id: 'a', text: 'Adams' },
        { id: 'b', text: 'Bush' },
      ],
    });
    const plan = planImport(r, cluesFromTable(parseTable('History\t200\tFirst president\tWashington')), 'replace');
    applyPlan(r, plan);
    expect(r.categories[0].image).toBeUndefined();
    const cl = r.categories[0].clues[0];
    expect([cl.type, cl.wheelId, cl.everyone, cl.timerSeconds, cl.choices]).toEqual(['standard', undefined, undefined, undefined, undefined]);
  });

  it('a first row whose answer is just "A" is a clue, not a header; more than 10 categories says which were left out', () => {
    expect(cluesFromTable(parseTable('First letter\tA\nLast letter\tZ'))).toHaveLength(2);
    const rows = Array.from({ length: 12 }, (_, i) => `Cat ${i + 1}\t200\tQ${i}\tA${i}`).join('\n');
    const plan = planImport(newRound('R', 6), cluesFromTable(parseTable(rows)), 'replace');
    expect(plan.leftOut).toEqual(['Cat 11', 'Cat 12']);
  });
});

describe('clue import: sheets as they copy', () => {
  it('a cell that starts with a quoted title keeps its quotes; a quote never closed is just text', () => {
    expect(parseTable('Movies\t200\t"I’ll be back" was said in this film\tThe Terminator')).toEqual([
      ['Movies', '200', '"I’ll be back" was said in this film', 'The Terminator'],
    ]);
    expect(parseTable('"A" b\t"A" or "B"')).toEqual([['"A" b', '"A" or "B"']]);
    expect(parseTable('"A\tB\nC\tD')).toEqual([
      ['"A', 'B'],
      ['C', 'D'],
    ]);
    // Quoted cells still hold line breaks, doubled quotes, and spaces after the closing quote.
    expect(parseTable('"Line 1\nLine 2"\t"Say ""hi"""\t""\tx')).toEqual([['Line 1\nLine 2', 'Say "hi"', '', 'x']]);
    expect(parseTable('"b" ,c\n')).toEqual([['b', 'c']]);
  });

  it('a category written once over its rows (merged or blank cells below it) is theirs too', () => {
    const clues = cluesFromTable(parseTable('Movies\t200\tQ1\tA1\n\t400\tQ2\tA2\n\t600\tQ3\tA3\nMusic\t200\tQ4\tA4\n\t400\tQ5\tA5'));
    expect(clues.map((c) => c.category)).toEqual(['Movies', 'Movies', 'Movies', 'Music', 'Music']);
    const plan = planImport(newRound('R', 2, [200, 400, 600]), clues, 'replace');
    expect(plan.round.categories.map((c) => c.title)).toEqual(['Movies', 'Music']);
    expect([q(plan.round, 0, 2), q(plan.round, 1, 1)]).toEqual(['Q3', 'Q5']);
    // With a header too; rows before any name still take the fallback.
    expect(cluesFromTable(parseTable('Category,Question,Answer\n,Q0,A0\nGeo,Q1,A1\n,Q2,A2'), 'Old').map((c) => c.category)).toEqual(['Old', 'Geo', 'Geo']);
  });
});

describe('clue import: 🤝 partner clues', () => {
  it('filling keeps a partner tile one, with its cards; one whose only content is a card is left alone', () => {
    const round = newRound('R', 2, [200, 400]);
    round.categories[0].title = 'Geo';
    setClueType(round, round.categories[0].clues[0], 'partner');
    setClueType(round, round.categories[0].clues[1], 'partner');
    setSlideText(round.categories[0].clues[1].cards![0], 'Mine');
    const plan = planImport(round, cluesFromTable(parseTable('Geo,200,G1,g1\nGeo,400,G2,g2')), 'fill');
    const [first, second] = plan.round.categories[0].clues;
    expect([first.type, slideText(first.questionSlide), first.cards?.length]).toEqual(['partner', 'G1', 1]);
    expect([slideText(second.questionSlide), slideText(second.cards![0])]).toEqual(['', 'Mine']);
    expect(plan.left).toBe(1);
  });

  it('replacing the board makes a partner tile a plain clue, without its rules and cards', () => {
    const r = newRound('R', 1, [200]);
    setClueType(r, r.categories[0].clues[0], 'partner');
    applyPlan(r, planImport(r, cluesFromTable(parseTable('History\t200\tFirst president\tWashington')), 'replace'));
    const cl = r.categories[0].clues[0];
    expect([cl.type, cl.partner, cl.cards]).toEqual(['standard', undefined, undefined]);
  });
});
