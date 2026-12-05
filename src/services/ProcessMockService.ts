import {
    Injectable,
    Inject,
    Optional,
    ProcessService,
    StdinService,
    StdoutService,
    StderrService,
    FileSystemDriver,
    WOCKER_DATA_DIR_KEY,
    FILE_SYSTEM_DRIVER_KEY
} from "@wocker/core";
import Path from "path";
import {MockReadStream} from "../makes/MockReadStream";
import {MockWriteStream} from "../makes/MockWriteStream";


@Injectable("CORE_PROCESS_SERVICE")
export class ProcessMockService extends ProcessService {
    protected _pwd: string;
    protected _uid: string | undefined = "1000";
    protected _gid: string | undefined = "1000";

    public constructor(
        @Inject(WOCKER_DATA_DIR_KEY)
        dataDir: string,
        @Inject(FILE_SYSTEM_DRIVER_KEY)
        protected readonly driver: FileSystemDriver,
        @Optional()
        stdinService: StdinService = new StdinService(new MockReadStream()),
        @Optional()
        stdoutService: StdoutService = new StdoutService(new MockWriteStream()),
        @Optional()
        stderrService: StderrService = new StdoutService(new MockWriteStream())
    ) {
        super(stdinService, stdoutService, stderrService);

        this._pwd = dataDir;
    }

    public get UID(): string | undefined {
        return this._uid;
    }

    public get GID(): string | undefined {
        return this._gid;
    }

    public get stdin(): MockReadStream {
        return this.stdinService.stream as MockReadStream;
    }

    public get stdout(): MockWriteStream {
        return this.stdoutService.stream as MockWriteStream;
    }

    public get stderr(): MockWriteStream {
        return this.stderrService.stream as MockWriteStream;
    }

    public pwd(path: string = ""): string {
        return Path.join(this._pwd, path);
    }

    public chdir(path: string): void {
        if(!this.driver.existsSync(path)) {
            throw new Error(`ENOENT: no such file or directory, chdir '${this._pwd}' -> '${path}'`);
        }

        this._pwd = path;
    }
}
