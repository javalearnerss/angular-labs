

/**
## 7. Dependency Injection

61. [Dependency Injection] How does Angular inject BookService into BookList?
62. [providedIn: root] What does it mean for BookService?
63. [Component Provider] What happens if BookService is provided at BookCard level?
64. [Hierarchical Injector] Which BookService instance will Angular select?
65. [Route-level Provider] When would you provide BookService at route level?
66. [inject()] How would you inject BookService using inject()?
67. [InjectionToken] Where could an InjectionToken be useful in BookGallery?
68. [useClass] When would you use useClass?
69. [useValue] How would you provide BookGallery configuration?
70. [useFactory] When would you need a factory provider?
71. [useExisting] What problem does useExisting solve?
72. [Multi Provider] Where could a multi provider be useful?

*/
============================================================================================================

61. [Dependency Injection] How does Angular inject BookService into BookList?

"Dependency Injection (DI) is a design pattern where a class doesn't create the objects it depends on. 
Something outside creates them and passes them in.

In Angular, a component or service asks for a dependency, and Angular's injector creates it and supplies it.

**The service**

import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface Book {
  id: number;
  title: string;
  author: string;
}

  @Injectable({ providedIn: 'root' })
  export class BookService {
    constructor(private http: HttpClient) {}

    getBooks(): Observable<Book[]> {
      return this.http.get<Book[]>('/api/books');
    }
  }

**Without DI**

  @Component({
    selector: 'app-book-list',
    templateUrl: './book-list.component.html'
  })
  export class BookList implements OnInit {
    books: Book[] = [];
    private bookService: BookService;

    constructor(http: HttpClient) {
      this.bookService = new BookService(http);   // I create it
    }

    ngOnInit() {
      this.bookService.getBooks()
        .subscribe(books => this.books = books);
    }
  }


`BookList` has to know how to build the service, and replacing it is difficult.

**With DI**

  @Component({
    selector: 'app-book-list',
    templateUrl: './book-list.component.html'
  })
  export class BookList implements OnInit {
    books: Book[] = [];

    constructor(private bookService: BookService) {}   // Angular supplies it

    ngOnInit() {
      this.bookService.getBooks()
        .subscribe(books => this.books = books);
    }
  }

When Angular creates `BookList`, it asks an **injector** for `BookService`. 
The injector creates the service on the first request and reuses it. Any other component that asks for it gets the same instance.

**How the injection happens**

It starts with `providedIn: 'root'`. 
This tells Angular that it can create a `BookService` for the whole app.

In `BookList`, the constructor parameter's **type**, `BookService`, tells Angular what is needed. 
The Angular compiler reads this at build time and generates code that works roughly like this:

new BookList(inject(BookService));

So when the `BookList` screen is about to be shown, Angular first asks an **injector** for `BookService`. 
An injector is the part of Angular that creates and keeps these objects.

It looks in the component, then its parent components, then the route and app levels. 
Here it finds `BookService` at the root.

If the service already exists, Angular returns it. If not, Angular creates it, 
first supplying the `HttpClient` that the service itself needs.

Finally, Angular passes the service into the constructor, and `ngOnInit()` uses it to load the books.

So the chain is:
BookList needs BookService → BookService needs HttpClient

Angular builds the whole chain, and I never write `new`."
============================================================================================================

62. [providedIn: root] What does it mean for BookService?

**What is `providedIn: 'root'`?**
"It's a setting on `@Injectable` that registers a service with the **root injector**, 
the app-level injector. The service is then available everywhere in the app.

**What it means for `BookService`**


  @Injectable({ providedIn: 'root' })
  export class BookService {
    private selectedBooks: Book[] = [];

    select(book: Book): void {
      this.selectedBooks.push(book);
    }

    getSelected(): Book[] {
      return this.selectedBooks;
    }
  }


**1. One shared instance**


  export class BookList {
    constructor(private bookService: BookService) {}

    choose(book: Book): void {
      this.bookService.select(book);
    }
  }

  export class SelectedBooks {
    constructor(private bookService: BookService) {}

    get books(): Book[] {
      return this.bookService.getSelected();
    }
  }


A book selected in `BookList` is available in `SelectedBooks`, because both use the **same object**.

**2. No need to register it**
  I don't add it to any `providers` array. I simply ask for it in a constructor.

**3. Created only when needed**
  Angular creates the service the first time something asks for it, not necessarily at app startup.

**4. Removed if unused**
  If nothing uses the service, the build can leave it out of the bundle. This is called **tree shaking**.

**One exception**

  @Component({
    selector: 'app-book-preview',
    templateUrl: './book-preview.component.html',
    providers: [BookService]
  })
  export class BookPreview {
    constructor(private bookService: BookService) {}
  }

Here, `BookPreview` gets its **own instance**, so it doesn't see the books selected elsewhere.

In short, `providedIn: 'root'` gives me one app-wide `BookService`, 
unless a lower level provides another. The data is held in memory, so it's lost when the page is refreshed."

============================================================================================================

63. [Component Provider] What happens if BookService is provided at BookCard level?

**What is a component provider?**
"It's a service listed in a component's `providers` array. Angular then creates a **separate instance for each copy of that component**.

**In BookGallery**

  @Injectable({ providedIn: 'root' })
  export class BookService {
    favouriteCount = 0;

    addFavourite(): void {
      this.favouriteCount++;
    }
  }

  @Component({
    selector: 'app-book-card',
    templateUrl: './book-card.component.html',
    providers: [BookService]          // component provider
  })
  export class BookCard implements OnDestroy {
    constructor(private bookService: BookService) {}

    markFavourite(): void {
      this.bookService.addFavourite();
    }

    ngOnDestroy() {
      // this card's BookService goes away with the card
    }
  }


**What happens**
**1. Every card gets its own service.** If the gallery shows 20 books, there are 20 `BookService` instances.
**2. Data isn't shared.** If I mark a favourite on one card, only that card's count becomes 1. Other cards and the root service stay at 0.
**3. The component provider wins.** `providedIn: 'root'` is still there, but `BookCard` finds the closer provider first.
**4. Children share the card's instance.** A button component inside `BookCard` receives the same service as that card, unless it provides its own.
**5. It's destroyed with the card.** When the card is removed, its service is removed too.

**When would I use it?**
Only when each card needs its **own temporary state**, such as whether its details are expanded.

For `BookService`, I wouldn't do it. It usually holds API calls and shared data, so one root instance is better. With separate instances, 
any caching would be repeated for every card, possibly causing extra API calls."
=========================================================================================================

64. [Hierarchical Injector] Which BookService instance will Angular select?

**What is a hierarchical injector?**
"An **injector** is the part of Angular that creates services and hands them out. 
Angular doesn't have just one. It has **several, arranged in levels**, and that arrangement is the **hierarchical injector**.

Think of asking for a book. You check **your own desk** first, then **your team's shelf**, 
then the **office library**. You take the first copy you find.

Angular searches the same way:

Component itself
      ↑
Parent components
      ↑
Route providers
      ↑
Root (whole app)

A service exists at a level only if it's **provided** there.

**In BookGallery**
Suppose the screen has this structure:

Root                      → BookService #1
├── Header
└── BookGallery           → BookService #2  (has providers)
    ├── BookCard
    └── BookPreview       → BookService #3  (has providers)


The service is registered at the root:


  @Injectable({ providedIn: 'root' })
  export class BookService {}

  `Header` has no closer provider, so it gets the **root** instance:

    @Component({
      selector: 'app-header',
      templateUrl: './header.component.html'
    })
    export class Header {
      constructor(private bookService: BookService) {}   // #1
    }


`BookGallery` provides its own:


    @Component({
      selector: 'app-book-gallery',
      templateUrl: './book-gallery.component.html',
      providers: [BookService]
    })
    export class BookGallery {
      constructor(private bookService: BookService) {}   // #2
    }


`BookCard` has none, so it looks at its parent:

  @Component({
    selector: 'app-book-card',
    templateUrl: './book-card.component.html'
  })
  export class BookCard {
    constructor(private bookService: BookService) {}   // #2 from BookGallery
  }


`BookPreview` has its own provider, so it stops there:


  @Component({
    selector: 'app-book-preview',
    templateUrl: './book-preview.component.html',
    providers: [BookService]
  })
  export class BookPreview {
    constructor(private bookService: BookService) {}   // #3
  }


**Search order**

The component itself → parent components → route providers (if any) → root.
If no provider is found, Angular throws a **`NullInjectorError`**.
So the answer is: Angular selects the instance from the **nearest provider**."

===============================================================================================

65. [Route-level Provider] When would you provide BookService at route level?

**What is a route-level provider?**
"It's a service listed in a route's `providers` array. That route and its child routes **share one instance**, 
separate from the rest of the app.

**When I'd use it**

I'd use it when one feature needs its **own shared state**. In BookGallery, 
the admin pages could share a selected book without affecting the public store.


  @Injectable()
  export class BookService {
    selectedBook?: Book;
  }



  export const routes: Routes = [
    {
      path: 'admin',
      component: AdminContainerComponent,
      providers: [BookService],            // route-level provider
      children: [
        { path: 'books', component: BooksPageComponent },
        { path: 'books/:bookId/edit-book', component: EditBookComponent }
      ]
    }
  ];



  @Component({
    selector: 'app-books-page',
    templateUrl: './books-page.component.html'
  })
  export class BooksPageComponent {
    constructor(private bookService: BookService) {}

    select(book: Book): void {
      this.bookService.selectedBook = book;
    }
  }



  @Component({
    selector: 'app-edit-book',
    templateUrl: './edit-book.component.html'
  })
  export class EditBookComponent implements OnInit {
    book?: Book;

    constructor(private bookService: BookService) {}

    ngOnInit() {
      this.book = this.bookService.selectedBook;   // same instance
    }
  }


The book selected on the list page is available on the edit page. In a real app, 
I'd still load it by `bookId` if nothing is selected, such as after a refresh.

**One thing to remember**

The route's instance is normally **not destroyed** when the user leaves admin. Its data is still there when they return.

**Which level to choose**

| Level | Use when |
|---|---|
| Root | The whole app shares it |
| Route | One feature shares it |
| Component | Each component needs its own |

For a `BookService` that only calls APIs, I'd keep it at **root**."

===============================================================================================
66. [inject()] How would you inject BookService using inject()?

**66. [inject()] How would you inject `BookService` using `inject()`?**

**What is `inject()`?**

"`inject()` is an Angular **function that asks the injector for a dependency**. It does the same job as constructor injection, without listing it in the constructor.

**In BookGallery**


import { Component, OnInit, inject } from '@angular/core';
import { BookService } from './book.service';

@Component({
  selector: 'app-book-list',
  templateUrl: './book-list.component.html'
})
export class BookList implements OnInit {
  private bookService = inject(BookService);
  books: Book[] = [];

  ngOnInit() {
    this.bookService.getBooks()
      .subscribe(books => this.books = books);
  }
}


**Compared with constructor injection**


export class BookList {
  constructor(private bookService: BookService) {}
}


Both follow the same injector rules, so they find the same instance.

**Where `inject()` helps**

A functional guard has no constructor, so I use `inject()`:


export const bookExistsGuard: CanActivateFn = route => {
  const bookService = inject(BookService);
  const id = Number(route.paramMap.get('bookId'));

  return bookService.exists(id);   // returns Observable<boolean>
};


**Where I can call it**

It works only in an **injection context**, such as a field initializer, a constructor or a functional guard.


export class BookList {
  private bookService = inject(BookService);   // correct

  refresh(): void {
    const service = inject(BookService);       // error
  }
}


So I inject once into a field and use that field in my methods.

I prefer `inject()` for its shorter syntax, especially with several dependencies or inherited classes. Constructor injection is still valid."

===============================================================================================

67. [InjectionToken] Where could an InjectionToken be useful in BookGallery?

**67. [InjectionToken] Where could an `InjectionToken` be useful in BookGallery?**

**What is an `InjectionToken`?**

"It's a **unique key** for injecting something that isn't a class, such as a string, number or configuration object.

Angular can use a class like `BookService` as its own key. An interface can't be used, because it disappears when TypeScript is compiled.

**In BookGallery**

I'd use it for app settings, such as the **API URL** and the number of books per page.


// app-config.ts
export interface AppConfig {
  apiUrl: string;
  pageSize: number;
}

export const APP_CONFIG = new InjectionToken<AppConfig>('app.config');


I provide the value once:


// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(),
    {
      provide: APP_CONFIG,
      useValue: { apiUrl: '/api', pageSize: 10 }
    }
  ]
};


Then `BookService` injects it:


@Injectable({ providedIn: 'root' })
export class BookService {
  private http = inject(HttpClient);
  private config = inject(APP_CONFIG);

  getBooks(page: number): Observable<Book[]> {
    return this.http.get<Book[]>(`${this.config.apiUrl}/books`, {
      params: { page, size: this.config.pageSize }
    });
  }
}


**Why it helps**

The service has no hardcoded settings. I can supply different values in another environment or in a test:


TestBed.configureTestingModule({
  providers: [
    provideHttpClient(),
    provideHttpClientTesting(),
    { provide: APP_CONFIG, useValue: { apiUrl: '/test-api', pageSize: 2 } }
  ]
});


I wouldn't create a token for `BookService` itself, because the class already works as its key."

=====================================================================================================

68. [useClass] When would you use useClass?

1. useClass

Use it when you want Angular to create an instance of a class.

Example:

export interface BookRepository {
  findAll(): Book[];
}

export class ApiBookRepository implements BookRepository {

  findAll(): Book[] {
    return [];
  }
}

Provider:

providers: [
  {
    provide: BOOK_REPOSITORY,
    useClass: ApiBookRepository
  }
]

This means:

"Angular, whenever someone asks for BOOK_REPOSITORY, create an ApiBookRepository object and give it to them."

Conceptually:

new ApiBookRepository()

Angular manages the object creation and its dependencies.

When useful?

When the dependency is a class with behavior.

Examples:

BOOK_REPOSITORY → ApiBookRepository
PAYMENT_SERVICE  → RazorpayPaymentService
NOTIFICATION     → EmailNotificationService


===========================================================================================================

69. [useValue] How would you provide BookGallery configuration?

## `useValue` in Angular

### Definition

`useValue` is used when **the object or value already exists and we want 
Angular DI to provide that exact object to other parts of the application.**

In other words:

> **`useValue` means: "Angular, don't create this dependency. I already have it — just provide it."**

---

## Real-world example: Payment SDK

Consider an e-commerce application that uses a third-party payment SDK.

The payment SDK creates a payment client for us:

typescript
const paymentClient = PaymentSDK.create({
  // configuration
});


At this point, `paymentClient` is already an object created by the **payment SDK**, not by Angular.

Now we want our Angular services to use this same payment client.

### Step 1: Create an InjectionToken

typescript
export const PAYMENT_CLIENT =
  new InjectionToken<PaymentClient>('PAYMENT_CLIENT');


The token gives Angular a unique key for this dependency.

### Step 2: Register the existing object

typescript
providers: [
  {
    provide: PAYMENT_CLIENT,
    useValue: paymentClient
  }
]


This tells Angular:

> "When someone asks for `PAYMENT_CLIENT`, give them this exact `paymentClient` object."

### Step 3: Inject it into a service

typescript
@Injectable()
export class PaymentService {

  constructor(
    @Inject(PAYMENT_CLIENT)
    private paymentClient: PaymentClient
  ) {}

  pay(amount: number) {
    return this.paymentClient.charge(amount);
  }
}


### What happens?

text
Third-party Payment SDK
          |
          | creates
          ↓
   paymentClient
   (already exists)
          |
          | useValue
          ↓
    Angular DI
          |
          ↓
    PaymentService


Angular **does not create** the `PaymentClient`.

It simply provides the **same existing object** to `PaymentService`.

---

## Why not `useClass`?

With:

typescript
{
  provide: PAYMENT_CLIENT,
  useClass: PaymentClient
}


Angular would be responsible for creating the object.

But in this scenario, the third-party SDK controls how `PaymentClient` is created.

Therefore:

text
useClass
    ↓
Angular creates the object


useValue
    ↓
Object already exists
    ↓
Angular provides that exact object


---

## Other real-world situations

The same pattern is useful when an object is created outside Angular, for example:

* Payment SDK client
* Analytics SDK instance
* Maps SDK instance
* WebSocket client
* Browser APIs such as `localStorage`
* A pre-created mock object in unit tests

### Interview answer

> **I use `useValue` when a dependency has already been created outside Angular and 
I want Angular's DI system to make that exact instance available to services or components. 
A common example is a third-party SDK such as a payment or analytics client, where the SDK controls object creation rather than Angular.**


==================================================================================================================================

70. [useFactory] When would you need a factory provider?


A **factory provider (`useFactory`)** is needed when Angular cannot simply use a class or an existing value because 
the dependency must be **created or selected using runtime logic and/or other injected dependencies**.

### Production example: E-commerce payment provider

An e-commerce application supports multiple payment gateways. The gateway is selected through 
**runtime configuration**, so the application code does not hardcode whether it should use Stripe or Razorpay.


export interface PaymentClient {
  pay(amount: number): Promise<string>;
}

export interface PaymentConfig {
  provider: 'stripe' | 'razorpay';
}


Because `PaymentClient` and `PaymentConfig` are interfaces, Angular cannot use them directly as DI tokens:


export const PAYMENT_CLIENT =
  new InjectionToken<PaymentClient>('PAYMENT_CLIENT');

export const PAYMENT_CONFIG =
  new InjectionToken<PaymentConfig>('PAYMENT_CONFIG');


Assume the runtime configuration has already been loaded into an `AppConfigService`:


@Injectable({ providedIn: 'root' })
export class AppConfigService {

  private config!: PaymentConfig;

  setPaymentConfig(config: PaymentConfig): void {
    this.config = config;
  }

  getPaymentConfig(): PaymentConfig {
    return this.config;
  }
}


Now the payment client factory can select the implementation:


export function paymentClientFactory(
  config: PaymentConfig,
  stripeClient: StripeClient,
  razorpayClient: RazorpayClient
): PaymentClient {

  switch (config.provider) {
    case 'stripe':
      return stripeClient;

    case 'razorpay':
      return razorpayClient;

    default:
      throw new Error(
        `Unsupported payment provider: ${config.provider}`
      );
  }
}


Register it with Angular:


{
  provide: PAYMENT_CLIENT,
  useFactory: paymentClientFactory,
  deps: [
    PAYMENT_CONFIG,
    StripeClient,
    RazorpayClient
  ]
}


Angular now performs this flow:

text
Runtime configuration
        ↓
   PAYMENT_CONFIG
        ↓
paymentClientFactory(...)
        ↓
 ┌───────────────┐
 │ StripeClient  │
 │ RazorpayClient│
 └───────────────┘
        ↓
   PAYMENT_CLIENT
        ↓
   CheckoutService


The consuming service is completely independent of the selected provider:


@Injectable({ providedIn: 'root' })
export class CheckoutService {

  constructor(
    @Inject(PAYMENT_CLIENT)
    private paymentClient: PaymentClient
  ) {}

  checkout(amount: number) {
    return this.paymentClient.pay(amount);
  }
}


### Why `useFactory` is needed here

The application cannot always say:


useClass: StripeClient


because the implementation depends on **runtime configuration**.

The factory contains the decision:


if provider === 'stripe'
    → StripeClient

if provider === 'razorpay'
    → RazorpayClient


Angular also injects the factory's dependencies through:


deps: [
  PAYMENT_CONFIG,
  StripeClient,
  RazorpayClient
]


So `useFactory` essentially means:

> **"Angular, inject the dependencies required by this factory, execute the factory, and use the object it returns as the dependency."**

### Difference from the other providers

text
useClass
→ Angular should create a specific class.

useValue
→ Angular should provide an already-existing value/object.

useFactory
→ Angular should run creation/selection logic and provide the result.


**Interview-ready one-liner:**

> I use `useFactory` when a dependency needs to be created or selected dynamically based on runtime conditions or other injected dependencies.

=======================================================================================================================================
71. [useExisting] What problem does `useExisting` solve?

useExisting is used when I want two different Angular DI tokens to resolve to the same existing provider instance.

The important point is that useExisting is an alias. It does not create a new instance.

A practical example

Suppose a reusable library defines an abstraction:

export abstract class Logger {
  abstract info(message: string): void;
  abstract error(message: string): void;
}

The library uses this abstraction:

@Injectable()
export class LibraryService {

  constructor(private logger: Logger) {}

  process(): void {
    this.logger.info('Processing started');
  }
}

The library doesn't know anything about my application's concrete logger.

In my application, I already have:

@Injectable({
  providedIn: 'root'
})
export class AppLogger implements Logger {

  info(message: string): void {
    console.log(message);
  }

  error(message: string): void {
    console.error(message);
  }
}

I can configure the abstraction:

providers: [
  {
    provide: Logger,
    useClass: AppLogger
  }
]

Now when LibraryService asks for Logger, Angular creates/provides an AppLogger.

Where useExisting comes in

Suppose the library exposes another DI token:

export const LIBRARY_LOGGER =
  new InjectionToken<Logger>('LIBRARY_LOGGER');

and some library component injects:

constructor(
  @Inject(LIBRARY_LOGGER)
  private logger: Logger
) {}

I already have an AppLogger provider in my application.

Instead of creating another provider instance for LIBRARY_LOGGER, I can create an alias:

providers: [
  AppLogger,

  {
    provide: LIBRARY_LOGGER,
    useExisting: AppLogger
  }
]

Now Angular has two tokens:

AppLogger token ──────────┐
                          │
                          ▼
                    AppLogger instance
                          ▲
                          │
LIBRARY_LOGGER token ─────┘

Both tokens resolve to the same object.

Why not useClass?

Consider:

{
  provide: LIBRARY_LOGGER,
  useClass: AppLogger
}

This tells Angular:

"Use AppLogger as the provider for LIBRARY_LOGGER."

Whereas:

{
  provide: LIBRARY_LOGGER,
  useExisting: AppLogger
}

tells Angular:

"Don't create another provider for this token. Give me the existing AppLogger provider."

So conceptually:

useClass

Token A ───────→ AppLogger instance #1
Token B ───────→ AppLogger instance #2

versus:

useExisting

Token A ───────┐
               ├────→ AppLogger instance #1
Token B ───────┘

The exact instance behavior also depends on the provider configuration/scope, 
but the key distinction is that useExisting establishes an alias to an existing provider.

Why would I actually need this?

The important interview point is:

I don't use useExisting just because I have a service. I use it when I need another DI token to refer to an already registered provider.

Typical situations include:

Library integration
A library defines an abstraction or InjectionToken, while my application already has an implementation.
Backward compatibility
An application has an old DI token and introduces a new token, but both should resolve to the same service.
Multiple names/tokens for one service
Different parts of an application intentionally use different tokens to access the same implementation.
Avoiding duplicate instances
I want different tokens to share the exact same configured service instance.

useClass vs useExisting vs useValue vs useFactory
A good interview summary is:


| Provider      | Meaning                                   |
| ------------- | ----------------------------------------- |
| `useClass`    | Create/use an instance of this class      |
| `useExisting` | Alias another existing provider           |
| `useValue`    | Use this specific value/object            |
| `useFactory`  | Create the value using a factory function |

One-line interview answer

useExisting creates an alias between two DI tokens so that both tokens resolve to the same existing provider instance. 
Unlike useClass, it doesn't ask Angular to create another instance; 
it's useful when an existing service needs to be exposed under another token, 
such as when integrating abstractions or tokens from a library.


========================================================================================================================
72. [Multi Provider] Where could a multi provider be useful?

A multi provider is useful when multiple implementations need to contribute to the same DI token.

You mark the provider with:

multi: true

Instead of Angular having one value for the token, Angular collects all registered values into an array.

Genuine e-commerce example: HTTP interceptors

An e-commerce application may need several cross-cutting HTTP behaviors:

Every HTTP request
       │
       ▼
Auth interceptor       → adds access token
       │
       ▼
Logging interceptor    → records request/response
       │
       ▼
Retry interceptor      → retries transient failures
       │
       ▼
Backend API

Each interceptor has a different responsibility, but all of them need to participate in the same HTTP request pipeline.

With the DI-based interceptor mechanism:

providers: [
  {
    provide: HTTP_INTERCEPTORS,
    useClass: AuthInterceptor,
    multi: true
  },
  {
    provide: HTTP_INTERCEPTORS,
    useClass: LoggingInterceptor,
    multi: true
  },
  {
    provide: HTTP_INTERCEPTORS,
    useClass: RetryInterceptor,
    multi: true
  }
]

Angular treats these as multiple contributions to HTTP_INTERCEPTORS; that token represents an array of registered interceptors.

Conceptually:

HTTP_INTERCEPTORS
       │
       ▼
[
  AuthInterceptor,
  LoggingInterceptor,
  RetryInterceptor
]

The important benefit is that different parts of the application can register additional interceptors without replacing the existing ones.

Why multi: true?

Without multi: true, you're effectively trying to provide one value for the token.

With:

multi: true

you're saying:

"Add this provider to the collection of providers for this token."

That's the core purpose of a multi provider.

Another production pattern

The same concept is useful for application/plugin architectures where several modules contribute implementations to one common token:

export const CHECKOUT_RULE =
  new InjectionToken<CheckoutRule[]>('CHECKOUT_RULE');

Different features can register:

{
  provide: CHECKOUT_RULE,
  useClass: CouponValidationRule,
  multi: true
},
{
  provide: CHECKOUT_RULE,
  useClass: InventoryValidationRule,
  multi: true
},
{
  provide: CHECKOUT_RULE,
  useClass: PaymentValidationRule,
  multi: true
}

A checkout service can then receive all rules and execute them.

One important modern Angular note

For new Angular applications, Angular currently recommends functional HTTP interceptors with withInterceptors() 
rather than DI-based HTTP_INTERCEPTORS; DI-based interceptors are still supported through withInterceptorsFromDi().

Interview answer

A multi provider is useful when multiple providers need to contribute to the same DI token. 
Angular collects them into an array instead of treating later providers as replacements. 
A classic production example is HTTP interceptors, where authentication, logging, retry, and other interceptors 
all contribute to the same interceptor chain.

