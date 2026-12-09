export default {
  "controls": [
    {
      "name": "mode",
      "label": "Serial trace",
      "value": "noise",
      "options": [
        [
          "noise",
          "Injected line noise"
        ],
        [
          "clean",
          "Clean stream"
        ],
        [
          "wrap",
          "Sequence rollover"
        ]
      ]
    },
    {
      "name": "chunk",
      "label": "Bytes per read",
      "value": 5,
      "min": 1,
      "max": 30
    }
  ],
  "view": "split",
  "chart": "bars",
  "download": "receiver-events"
};
