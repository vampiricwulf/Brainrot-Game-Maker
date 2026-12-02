<!--
  Under a clue's or the Final's answer, while 📺 On stream › Show the question above the answer is on: a note that the
  question shows over this answer on stream (▶ Preview draws it so), with Turn off (one step in the editor's history,
  for every answer). ClueEditor and FinalEditor show it, with SlideEditor's `previewabove`.
-->
<script lang="ts">
  import { app } from '../lib/app.svelte';
  import { step as record } from '../lib/history.svelte';

  function off(): void {
    record('Question above the answer off', () => {
      const stream = app.game.settings.stream;
      if (stream) delete stream.questionOnAnswer;
    });
  }
</script>

<p class="recap-note muted small" data-recap-note>
  📺 The question shows above this answer on stream (▶ Play › 📺 On stream; ▶ Preview shows it) ·
  <button class="ghost small" onclick={off} title="Every clue’s and the Final’s answer: no band with the question over it">Turn off</button>
</p>

<style>
  .recap-note {
    margin: 0;
  }
</style>
