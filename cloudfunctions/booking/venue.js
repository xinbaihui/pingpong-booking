var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// <stdin>
var stdin_exports = {};
__export(stdin_exports, {
  begins: () => begins,
  courts: () => courts,
  cutoff: () => cutoff,
  nextRefresh: () => nextRefresh,
  slotCount: () => slotCount,
  slotMs: () => slotMs,
  slotTime: () => slotTime,
  validDate: () => validDate,
  venueDays: () => venueDays
});
module.exports = __toCommonJS(stdin_exports);

// miniprogram/utils/venue-time.ts
var dayMs = 864e5;
var offset = 8 * 36e5;
function venueDays(now) {
  const weekdays = ["\u5468\u65E5", "\u5468\u4E00", "\u5468\u4E8C", "\u5468\u4E09", "\u5468\u56DB", "\u5468\u4E94", "\u5468\u516D"];
  return Array.from({ length: 4 }, (_, i) => {
    const date = new Date(now + offset + i * dayMs);
    const key = date.toISOString().slice(0, 10);
    return {
      date: key,
      label: i === 0 ? "\u4ECA\u5929" : weekdays[date.getUTCDay()],
      short: key.slice(5).replace("-", "/")
    };
  });
}
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().startsWith(value + "T");
}
var slotMs = 18e5;
function nextRefresh(now) {
  return slotMs - now % slotMs;
}
function slotTime(index) {
  return Math.floor(10 + index / 2) + ":" + (index % 2 ? "30" : "00");
}
function begins(segment) {
  return Date.parse(segment.date + "T10:00:00+08:00") + segment.startSlot * slotMs;
}
function cutoff(segments) {
  return Math.min(...segments.map(begins)) - 36e5;
}

// shared/schedule.ts
var courts = [1, 2, 3, 4, 5];
var slotCount = 22;
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  begins,
  courts,
  cutoff,
  nextRefresh,
  slotCount,
  slotMs,
  slotTime,
  validDate,
  venueDays
});
