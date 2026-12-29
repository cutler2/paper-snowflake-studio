# From the test page

The code behind the private test page that the CEO tried, for reference while building. It is not part of the app, was never reviewed, and is removed in the same change once built.

- `chat.js`: the request to copy, finding the answer in what is pasted, and which pictures the person named.
- `alike.js`: when two flakes look too much alike.
- `app.js`: the steps, the pictures to select and the ranked mix of flakes.

Found on the way:
- Some selections take 10 to 20 seconds to fill, because pictures that don't fit are tried again and again.
- The page keeps the description and the answer in `localStorage`. The app should forget them when it is closed.
- "Our dog" does not count a dog bone as named, and "the cup" does not count a trophy. The CEO was told of both and did not object.
- The new request was tried by the CEO, but the change lead only tested with `test/answers.json`, which answers the old one.
