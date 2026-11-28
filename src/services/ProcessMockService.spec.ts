import {describe, it, expect, beforeEach} from "@jest/globals";
import {vol} from "memfs";
import {
    ApplicationContext,
    ProcessService,
    StdinService,
    StdoutService,
    StderrService,
    STDIN_KEY,
    STDOUT_KEY,
    STDERR_KEY,
    WOCKER_DATA_DIR_KEY,
    FILE_SYSTEM_DRIVER_KEY
} from "@wocker/core";
import {Test, MockReadStream, MockWriteStream} from "../makes";
import {ProcessMockService} from "./";


describe("ProcessMockService", () => {
    const HOME_DIR = "/home/wocker-test";
    let context: ApplicationContext;

    beforeEach(async () => {
        vol.reset();
        vol.fromJSON({
            "foo/bar.txt": "test"
        }, HOME_DIR);

        context = await Test
            .createTestingModule({})
            .overrideProvider(FILE_SYSTEM_DRIVER_KEY).useValue(vol)
            .overrideProvider(WOCKER_DATA_DIR_KEY).useValue(HOME_DIR)
            .build();
    });

    it("should return ProcessMockService when requesting ProcessService from context", () => {
        const processService = context.get(ProcessService),
              processMockService = context.get(ProcessMockService);

        expect(processService).toBe(processMockService);
    });

    it("should return current working directory", () => {
        const processService = context.get(ProcessService);

        expect(processService.pwd()).toBe(HOME_DIR);
    });

    it("should change current working directory", () => {
        const processService = context.get(ProcessMockService);

        expect(processService.pwd()).toBe(HOME_DIR);
        expect(processService.pwd("foo")).toBe(`${HOME_DIR}/foo`);

        processService.cd("foo");

        expect(processService.pwd()).toBe(`${HOME_DIR}/foo`);
    });

    it("should throw error when changing to non-existent directory", () => {
        const processService = context.get(ProcessMockService),
              nonExistentDir = "/non/existent/dir";

        expect(() => processService.chdir(nonExistentDir))
            .toThrow(`ENOENT: no such file or directory, chdir '${HOME_DIR}' -> '${nonExistentDir}'`);
    });

    describe("streams", () => {
        it("should mock streams under the core tokens", () => {
            expect(context.get(STDIN_KEY)).toBeInstanceOf(MockReadStream);
            expect(context.get(STDOUT_KEY)).toBeInstanceOf(MockWriteStream);
            expect(context.get(STDERR_KEY)).toBeInstanceOf(MockWriteStream);
        });

        it("should give the stream services the mocked streams", () => {
            expect(context.get(StdinService).stream).toBe(context.get(STDIN_KEY));
            expect(context.get(StdoutService).stream).toBe(context.get(STDOUT_KEY));
            expect(context.get(StderrService).stream).toBe(context.get(STDERR_KEY));
        });

        it("should expose the mocked streams through ProcessService", () => {
            const processService = context.get(ProcessService);

            expect(processService.stdin).toBe(context.get(STDIN_KEY));
            expect(processService.stdout).toBe(context.get(STDOUT_KEY));
            expect(processService.stderr).toBe(context.get(STDERR_KEY));
        });

        it("should keep stdout and stderr streams separate", () => {
            expect(context.get(STDOUT_KEY)).not.toBe(context.get(STDERR_KEY));
        });

        it("should create new streams for every testing module", async () => {
            const other = await Test
                .createTestingModule({})
                .overrideProvider(FILE_SYSTEM_DRIVER_KEY).useValue(vol)
                .overrideProvider(WOCKER_DATA_DIR_KEY).useValue(HOME_DIR)
                .build();

            expect(other.get(STDOUT_KEY)).not.toBe(context.get(STDOUT_KEY));
        });

        it("should allow overriding a stream with a custom one", async () => {
            const stdout = new MockWriteStream(),
                  other = await Test
                      .createTestingModule({})
                      .overrideProvider(FILE_SYSTEM_DRIVER_KEY).useValue(vol)
                      .overrideProvider(WOCKER_DATA_DIR_KEY).useValue(HOME_DIR)
                      .overrideProvider(STDOUT_KEY).useValue(stdout)
                      .build();

            other.get(StdoutService).write("baz");

            expect(stdout.read().toString()).toBe("baz");
        });

        it("should write to stdout via ProcessService", () => {
            const processService = context.get(ProcessMockService);

            processService.write("foo");

            expect(processService.stdout.read().toString()).toBe("foo");
            expect(processService.stderr.read()).toBeNull();
        });

        it("should write to stderr without touching stdout", () => {
            const stderrService = context.get(StderrService),
                  processService = context.get(ProcessMockService);

            stderrService.write("bar");

            expect(processService.stderr.read().toString()).toBe("bar");
            expect(processService.stdout.read()).toBeNull();
        });

        it("should report TTY state per stream", () => {
            expect(context.get(StdinService).isTTY).toBe(false);
            expect(context.get(StdoutService).isTTY).toBe(true);
            expect(context.get(StderrService).isTTY).toBe(true);
        });

        it("should switch raw mode only when stdin is a TTY", () => {
            const stdinService = context.get(StdinService),
                  stream = context.get<MockReadStream>(STDIN_KEY);

            stdinService.setRawMode(true);

            expect(stream.isRaw).toBe(false);

            stream.isTTY = true;
            stdinService.setRawMode(true);

            expect(stream.isRaw).toBe(true);
        });
    });
});
