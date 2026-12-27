Exams now sort **Mid, Final, Test**, and the send button follows the dorm choice from the Water page. It stays hidden until you set `TELEGRAM`.

**Where exams go:** an `exams` folder next to `index.html`.

1. On GitHub, tap **Add file → Create new file**, type `exams/readme.txt` and commit.
2. Open `exams`, then **Add file → Upload files**. Use names like `physics-mid-2017.pdf`.
3. Add a line in `EXAMS` in `index.html`, or the file won't show:

```js
{course:"Physics", type:"Mid", year:"2017 E.C.", sem:1, answers:false, size:"0.8 MB", file:"exams/physics-mid-2017.pdf"},
```

The `course` must match the name in the app exactly, and `type` must be `Mid`, `Final` or `Test`.
