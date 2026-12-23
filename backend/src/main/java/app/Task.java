package app;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
public class Task {
    @Id @GeneratedValue public Long id;
    @Column(length = 1000) public String title;
    public Long noteId;
    public String owner;
    public LocalDate due;
    public String priority;
    @Column(length = 2000) public String quote;
    public boolean verified;
    public boolean done;
    @Column(length = 2000) public String summary;
}
