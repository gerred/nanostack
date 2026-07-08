# make-pdf Reference

## When To Run It

Watch for markdown-to-PDF intent. Any of these patterns -> run `$P generate`:

- "make/export/print this markdown as a PDF"
- "turn this letter/essay/doc into a PDF"

If the user has a `.md` file open and says "make it look nice", propose
`$P generate --cover --toc` and ask before running.

## Common Flags

```text
Page layout:
  --margins <dim>            1in (default) | 72pt | 2.54cm | 25mm
  --page-size letter|a4|legal

Structure:
  --cover                    Cover page (title, author, date, hairline rule)
  --toc                      Clickable TOC with page numbers
  --no-chapter-breaks        Don't start a new page at every H1

Branding:
  --watermark <text>         Diagonal watermark ("DRAFT", "CONFIDENTIAL")
  --header-template <html>   Custom running header
  --footer-template <html>   Custom footer (mutex with --page-numbers)
  --no-confidential          Suppress the CONFIDENTIAL right-footer

Output:
  --page-numbers             "N of M" footer (default on)
  --tagged                   Accessible PDF (default on)
  --outline                  PDF bookmarks from headings (default on)
  --quiet                    Suppress progress on stderr
  --verbose                  Per-stage timings

Network:
  --allow-network            Fetch external images. Off by default
                             (blocks tracking pixels).

Metadata:
  --title "..."              Document title (defaults to first H1)
  --author "..."             Author for cover + PDF metadata
  --date "..."               Date for cover (defaults to today)
```

## Debugging

- Blank output: check browse daemon with `$B status`.
- Fragmented copy-paste: remove fenced code blocks and regenerate.
- Paged.js timeout: drop `--toc` if there are no headings.
- External image missing: add `--allow-network`.
- Too tall/wide: use `--page-size a4` or `--margins 0.75in`.

## Output Contract

```text
stdout: /tmp/letter.pdf          <- just the path, one line
stderr: Rendering HTML...        <- progress spinner (unless --quiet)
        Generating PDF...
        Done in 1.5s. 43 words · 22KB · /tmp/letter.pdf

exit code: 0 success / 1 bad args / 2 render error / 3 Paged.js timeout
           / 4 browse unavailable
```

Capture the path: `PDF=$($P generate letter.md)` then use `$PDF`.
