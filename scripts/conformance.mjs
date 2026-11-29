#!/usr/bin/env node
// 用 mcp-kit 的一致性检查跑一遍工具定义：命名、描述、schema、四个 annotation。
// 只在本地/CI 用，不参与运行时；有 error 级问题就退出 1。
import { checkToolDefinitions } from "@yhuan416/mcp-kit/conformance";
import { buildTools } from "../src/tools/index.js";

const tools = buildTools({}, {});
const issues = checkToolDefinitions(tools);
const errors = issues.filter((i) => i.level === "error");
const warnings = issues.filter((i) => i.level === "warn");

for (const issue of issues) {
  const line = `${issue.level.toUpperCase()} ${issue.code}: ${issue.message}`;
  if (issue.level === "error") console.error(line);
  else console.warn(line);
}
console.log(
  `conformance: ${tools.length} tools, ${errors.length} error(s), ${warnings.length} warning(s)`,
);
if (errors.length > 0) process.exit(1);
