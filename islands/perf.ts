import perf from "virtual:sunrise-islands/perf";
import site from "virtual:sunrise-islands";
import { start } from "./client";

start({ ...site, ...perf });
