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
    record Update(String owner, LocalDate due, boolean done) {}

    private final GeminiClient gemini;
    private final TaskRepository tasks;

    public ApiController(GeminiClient gemini, TaskRepository tasks) {
        this.gemini = gemini; this.tasks = tasks;
    }

    @GetMapping("/tasks")
    List<Task> list() {
        Comparator<Task> order = Comparator.<Task, Boolean>comparing(t -> t.done)
            .thenComparing(t -> t.due, Comparator.nullsLast(Comparator.naturalOrder()))
            .thenComparingInt(t -> "high".equals(t.priority) ? 0 : "medium".equals(t.priority) ? 1 : 2);
        return tasks.findAll().stream().sorted(order).toList();
    }

    @PostMapping("/notes")
    List<Task> add(@RequestBody NoteRequest note) {
        if (note.text() == null || note.text().isBlank() || note.date() == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Add notes and a date.");
        GeminiClient.Extraction result;
        try {
            result = gemini.extract(note.text(), note.date());
        } catch (Exception e) {
            e.printStackTrace();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Gemini request failed.");
        }
        return tasks.saveAll(result.items().stream().map(i -> {
            Task t = new Task();
            t.title = i.title();
            t.owner = i.owner();
            t.due = parse(i.due());
            t.priority = i.priority();
            t.quote = i.quote();
            t.verified = i.quote() != null && !i.quote().isBlank() && note.text().contains(i.quote());
            t.summary = result.summary();
            return t;
        }).toList());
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
