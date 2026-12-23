package app;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class ApiController {
    record NoteRequest(String text, LocalDate date) {}
    record NoteResult(Note note, List<Task> tasks) {}
    record Update(String owner, LocalDate due, boolean done) {}

    static final Comparator<Task> FOR_DISPLAY =
        Comparator.<Task, Boolean>comparing(t -> t.done)
            .thenComparing(t -> t.due, Comparator.nullsLast(Comparator.naturalOrder()))
            .thenComparingInt(t -> "high".equals(t.priority) ? 0 : "medium".equals(t.priority) ? 1 : 2);

    private final GeminiClient gemini;
    private final TaskRepository tasks;
    private final NoteRepository notes;

    public ApiController(GeminiClient gemini, TaskRepository tasks, NoteRepository notes) {
        this.gemini = gemini; this.tasks = tasks; this.notes = notes;
    }

    @GetMapping("/health")
    java.util.Map<String, String> health() {
        return java.util.Map.of("status", "ok");
    }

    @GetMapping("/tasks")
    List<Task> list() {
        return sortForDisplay(tasks.findAll());
    }

    static List<Task> sortForDisplay(List<Task> list) {
        return list.stream().sorted(FOR_DISPLAY).toList();
    }

    @GetMapping("/notes")
    List<Note> notes() {
        return notes.findAllByOrderByIdDesc();
    }

    @PostMapping("/notes")
    NoteResult add(@RequestBody NoteRequest note) {
        if (note.text() == null || note.text().isBlank() || note.date() == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Add notes and a date.");
        GeminiClient.Extraction result;
        try {
            result = gemini.extract(note.text(), note.date());
        } catch (Exception e) {
            e.printStackTrace();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Gemini request failed.");
        }
        Note saved = new Note();
        saved.text = note.text();
        saved.date = note.date();
        saved.summary = result.summary();
        saved = notes.save(saved);

        Note savedNote = saved;
        List<Task> added = tasks.saveAll(result.items().stream().map(i -> {
            Task t = new Task();
            t.noteId = savedNote.id;
            t.title = i.title();
            t.owner = i.owner();
            t.due = parse(i.due());
            t.priority = i.priority();
            t.quote = i.quote();
            t.verified = QuoteCheck.verify(note.text(), i.quote());
            t.summary = result.summary();
            return t;
        }).toList());
        return new NoteResult(saved, added);
    }

    @PutMapping("/tasks/{id}")
    Task update(@PathVariable Long id, @RequestBody Update u) {
        Task t = tasks.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        t.owner = u.owner(); t.due = u.due(); t.done = u.done();
        return tasks.save(t);
    }

    private static LocalDate parse(String s) {
        try { return LocalDate.parse(s); } catch (Exception e) { return null; }
    }
}
