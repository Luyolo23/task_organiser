package app;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
public class Note {
    @Id @GeneratedValue public Long id;
    @Column(length = 20000) public String text;
    public LocalDate date;
    @Column(length = 2000) public String summary;
}
