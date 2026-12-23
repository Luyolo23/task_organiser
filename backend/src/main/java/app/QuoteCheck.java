package app;

public final class QuoteCheck {
    private QuoteCheck() {}

    /**
     * True only when the quote appears word for word in the notes.
     * Line breaks and repeated spaces are ignored, but wording and case must match.
     */
    public static boolean verify(String notes, String quote) {
        if (notes == null || quote == null || quote.isBlank()) return false;
        return squash(notes).contains(squash(quote));
    }

    private static String squash(String s) {
        return s.replaceAll("\\s+", " ").trim();
    }
}
