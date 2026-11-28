import {
    Scanner,
    Global,
    Module,
    ApplicationContext,
    InjectionToken,
    ProviderType,
    DynamicModule,
    ProcessService,
    STDIN_KEY,
    STDOUT_KEY,
    STDERR_KEY,
    Type,
    ModuleMetadata
} from "@wocker/core";
import {ProcessMockService} from "../services";
import {MockReadStream} from "./MockReadStream";
import {MockWriteStream} from "./MockWriteStream";


export class TestingModuleBuilder {
    protected readonly moduleType: Type;
    protected readonly overrideProviders: Map<InjectionToken, ProviderType>;
    protected readonly overrideModules: Map<Type, Type | DynamicModule>;

    public constructor(metadata: ModuleMetadata) {
        this.moduleType = this.createModule(metadata);
        this.overrideProviders = new Map();
        this.overrideModules = new Map();

        this.overrideProvider(ProcessService).useProvider(ProcessMockService)
            .overrideProvider(STDIN_KEY).useValue(new MockReadStream())
            .overrideProvider(STDOUT_KEY).useValue(new MockWriteStream())
            .overrideProvider(STDERR_KEY).useValue(new MockWriteStream());
    }

    protected createModule(metadata: ModuleMetadata) {
        @Global()
        @Module(metadata)
        class TestingModule {}

        return TestingModule;
    }

    public overrideProvider(token: InjectionToken) {
        const _this: TestingModuleBuilder = this;

        return {
            useProvider(type: ProviderType) {
                _this.overrideProviders.set(token, type);

                return _this;
            },
            useClass(useClass: Type) {
                _this.overrideProviders.set(token, {
                    provide: token,
                    useClass: useClass
                });

                return _this;
            },
            useValue(value: any) {
                _this.overrideProviders.set(token, {
                    provide: token,
                    useValue: value
                });

                return _this;
            }
        };
    }

    public overrideModule(module: Type) {
        const _this: TestingModuleBuilder = this;

        return {
            useModule: (newModule: Type | DynamicModule) => {
                this.overrideModules.set(module, newModule);

                return _this;
            }
        };
    }

    public async build(): Promise<ApplicationContext> {
        const _this = this;

        class TestScanner extends Scanner {
            protected scanModule(moduleDefinition: Type | DynamicModule) {
                const type = this.isDynamicModule(moduleDefinition)
                    ? moduleDefinition.module
                    : moduleDefinition;

                if(_this.overrideModules.has(type)) {
                    return super.scanModule(_this.overrideModules.get(type));
                }

                return super.scanModule(moduleDefinition);
            }

            protected scanRoutes(): void {
                _this.overrideProviders.forEach((provider, token): void => {
                    this.container.replace(token, provider);
                });

                super.scanRoutes();
            }
        }

        const scanner = new TestScanner();

        await scanner.scan(this.moduleType);

        return new ApplicationContext(this.moduleType, scanner.container);
    }
}
