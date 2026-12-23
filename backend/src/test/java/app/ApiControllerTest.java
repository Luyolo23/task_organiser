package app;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class ApiControllerTest {

    private static Task task(String title, String owner, LocalDate due, String priority, boolean done) {
        Task t = new Task();
        t.title = title; t.owner = owner; t.due = due; t.priority = priority; t.done = done;
        return t;
    }

    @Test
    void sortsOpenUrgentDueFirstAndDoneLast() {
        Task done = task("done", "A", LocalDate.of(2026, 1, 1), "high", true);
        Task noDue = task("no due", "A", null, "high", false);
        Task low = task("low", "A", LocalDate.of(2026, 1, 2), "low", false);
        Task high = task("high", "A", LocalDate.of(2026, 1, 2), "high", false);
        Task overdue = task("overdue", "A", LocalDate.of(2025, 12, 31), "medium", false);

        List<Task> sorted = ApiController.sortForDisplay(List.of(done, noDue, low, high, overdue));

        assertEquals(List.of("overdue", "high", "low", "no due", "done"),
            sorted.stream().map(t -> t.title).toList());
    }

    @Test
    void quoteCheckIgnoresWhitespaceButNotWording() {
        String notes = "Thandi will fix\nthe   login bug by Friday.";
        assertTrue(QuoteCheck.verify(notes, "fix the login bug"));
        assertFalse(QuoteCheck.verify(notes, "fix the signup bug"));
        assertFalse(QuoteCheck.verify(notes, ""));
        assertFalse(QuoteCheck.verify(notes, null));
    }

    @Test
    void notesWithoutActionsStillSaveAndReturnSummary() {
        GeminiClient gemini = mock(GeminiClient.class);
        TaskRepository tasks = mock(TaskRepository.class);
        NoteRepository notes = mock(NoteRepository.class);
        when(gemini.extract(any(), any()))
            .thenReturn(new GeminiClient.Extraction("Just a chat, no follow-up.", List.of()));
        when(notes.save(any())).thenAnswer(inv -> {
            Note n = inv.getArgument(0);
            n.id = 7L;
            return n;
        });
        when(tasks.saveAll(any())).thenAnswer(inv -> inv.getArgument(0));

        var controller = new ApiController(gemini, tasks, notes);
        var result = controller.add(new ApiController.NoteRequest("Great chat.", LocalDate.of(2026, 1, 5)));

        assertEquals("Just a chat, no follow-up.", result.note().summary);
        assertEquals(7L, result.note().id);
        assertTrue(result.tasks().isEmpty());
        verify(notes).save(any());
    }
}
