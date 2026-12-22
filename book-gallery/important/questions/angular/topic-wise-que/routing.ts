/**
93.  [Angular Router] How would you design BookGallery routes?
94.  [Route Parameters] How would you implement /books/:id?
95.  [Query Parameters] How would you implement /books?category=java?
96.  [Multiple Query Parameters] How would you represent search, filter and sorting in the URL?
97.  [Child Routes] When would Book Details need child routes?
98.  [Lazy Loading] How would you lazy-load the Book feature?
99.  [CanActivate] How would you protect Add/Edit Book?
100. [CanActivateChild] When would you use it for Admin routes?
101. [CanDeactivate] How would you prevent losing unsaved Book changes?
102. [CanMatch] When would you use it instead of CanActivate?
103. [Route Resolver] When would you resolve Book Details before navigation?
104. [Route Data] How would you pass metadata to Admin routes?
105. [Route-level Providers] Why might BookGallery need them?
106. [Router Events] How would you track navigation/loading?
107. [Preloading] When would you preload the Books feature?

*/


==================================================================================================
93.  [Angular Router] How would you design BookGallery routes?

"**Angular Router** is Angular's built-in library for moving between screens in a **single page application**.

A traditional website loads a new page from the server for every click. An Angular app loads its main page once. 
After that, the router watches the URL and swaps only the part of the screen that needs to change.

In BookGallery, when a user goes from `/home` to `/books`, the header and menu stay where they are. 
Only the content area changes, from the home page to the list of books.

It does this using a list of **routes**, where each URL is linked to a component:


{ path: 'books', component: BooksComponent }


The matching component appears inside `<router-outlet>`.

The URL still behaves as users expect. They can bookmark a page, share it and use the Back button.

Besides navigation, the router also handles **URL parameters**, **lazy loading** and **route guards**."


In BookGallery, I divided the routes into **login, the public store and admin**:


export const routes: Routes = [
  { path: 'login', component: LoginComponent },


The store and admin look different, so each has its own **parent layout**, with pages as **child routes**. 
In the store, I also **lazy load** the books page, so its code is downloaded only when someone visits `/books`:


  {
    path: '',
    component: StoreContainerComponent,
    children: [
      { path: '', component: HomeComponent },
      { path: 'home', redirectTo: '', pathMatch: 'full' },
      {
        path: 'books',
        loadComponent: () => import('./features/books/books.component')
          .then(c => c.BooksComponent)
      },
      { path: 'search', component: SearchComponent }
    ]
  },


Admin follows the same pattern. Here I add `canActivateChild` to protect every child page, and redirect `/admin` to the dashboard:


  {
    path: 'admin',
    component: AdminContainerComponent,
    canActivateChild: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardPageComponent },
      { path: 'books', component: BooksPageComponent },
      { path: 'books/add-book', component: AddBookComponent },
      { path: 'books/:bookId/edit-book', component: EditBookComponent }
    ]
  },


At the end, a wildcard route handles unknown URLs:


  { path: '**', redirectTo: '' }



When an admin chooses to edit a book, I navigate from :


this.router.navigate(['/admin/books', bookId, 'edit-book']);


The edit component then reads the ID from the URL:


const bookId = this.route.snapshot.paramMap.get('bookId');


Finally, the guard only works in the browser, so my Spring Boot backend also checks authorisation."
========================================================================================================
94.  [Route Parameters] How would you implement /books/:id?

"A route parameter is the changing part of a URL. In `/books/:id`, `:id` is a placeholder, so `/books/42` means I want book 42.

First, I define the route:


{ path: 'books/:id', component: BookDetailComponent }


When a user selects a book, I navigate to it:


this.router.navigate(['/books', book.id]);


The detail component then reads the ID from the URL and fetches that book:


ngOnInit() {
  this.route.paramMap
    .pipe(
      map(params => Number(params.get('id'))),
      switchMap(id => this.bookService.getBook(id).pipe(
        catchError(() => {
          this.router.navigate(['/not-found']);
          return EMPTY;
        })
      ))
    )
    .subscribe(book => this.book = book);
}


The URL gives me a string, so I convert it with `Number()`.

I use `paramMap` instead of `snapshot` because Angular **reuses the component** when the user goes from `/books/1` to `/books/2`. The snapshot would keep the old value, while `paramMap` emits the new one.

I use `switchMap` so that if the ID changes quickly, the old request is cancelled and an older book doesn't overwrite the newer one.

Finally, if the request fails, I send the user to a not-found page. I handle the error inside `switchMap`, so later ID changes still work."

---

**Check before the interview**

- Your routes need a `not-found` entry. With only the earlier wildcard, `/not-found` would redirect to the home page.
- Your notes say a resolver was in the "earlier design", but the Q93 routes don't have one. Mention it only as an alternative unless you built it.
============================================================================================================================

95.  [Query Parameters] How would you implement /books?category=java?

**What are query parameters?**

Query parameters are optional key-value pairs added to the end of a URL after a `?`. 
They describe *how* to show a page (filter, sort, page number), not *which* page to show.


/books?category=java&page=2&sort=title
  |      |             |        |
 path   key=value   key=value  key=value


- The path (`/books`) decides which component loads.
- The query params (`category`, `page`, `sort`) are extra settings the component can read.
- Separate pairs with `&`.
- Values are always strings.

**Why use them?**

- They are optional: `/books` and `/books?category=java` both work.
- The filter lives in the URL, so users can bookmark it, share it, and the browser Back button restores it.
- Refreshing the page keeps the filter.

**How to use them: 3 operations**

**1. Set them (navigate with params)**


this.router.navigate(['/books'], {
  queryParams: { category: 'java', page: 1 }
});
// URL becomes /books?category=java&page=1


**2. Read them**


this.route.queryParamMap.subscribe(params => {
  const category = params.get('category');       // 'java' or null
  const page = Number(params.get('page') ?? 1);  // 1 by default
});


**3. Change one and keep the rest**


this.router.navigate([], {
  queryParams: { page: 2 },
  queryParamsHandling: 'merge'
});
// /books?category=java&page=1  becomes  /books?category=java&page=2


Without `merge`, the new params replace all the old ones, and `category` would be lost.

**Remove a param** by setting it to `null`:


this.router.navigate([], {
  queryParams: { category: null },
  queryParamsHandling: 'merge'
});
// /books?category=java&page=2  becomes  /books?page=2


**Full example: category filter**


export class BookGalleryComponent implements OnInit {
  books: Book[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private bookService: BookService
  ) {}

  ngOnInit() {
    // runs every time the query params change
    this.route.queryParamMap
      .pipe(
        map(params => params.get('category')),
        switchMap(category => this.bookService.getBooks(category))
      )
      .subscribe(books => this.books = books);
  }

  selectCategory(category: string) {
    this.router.navigate([], {
      queryParams: { category, page: 1 },
      queryParamsHandling: 'merge'
    });
  }
}


**Flow:**
1. User clicks "Java", so `selectCategory('java')` runs.
2. The URL changes to `/books?category=java&page=1`.
3. `queryParamMap` emits the new params.
4. `switchMap` fetches Java books and the list updates.

**Route params vs query params**

| | Route param | Query param |
|---|---|---|
| Example | `/books/42` | `/books?category=java` |
| Purpose | identifies the resource | filters or options |
| Required? | yes | no |
| Defined in routes? | yes (`:id`) | no |
| Read with | `paramMap` | `queryParamMap` |



=================================================================================================================================
96.  [Multiple Query Parameters] How would you represent search, filter and sorting in the URL?

**Idea:** put each control in its own query parameter, so the whole state of the page is in the URL.


/books?search=spring&category=java&sort=price&order=asc&page=2


| Param       | Purpose                |
|---          |---                     |
| `search`    | text typed by the user |
| `category`  | filter                 |
| `sort`      | field to sort by       |
| `order`     | `asc` or `desc`        |
| `page`      | pagination             |

**Set them**


applyFilters() {
  this.router.navigate(['/books'], {
    queryParams: {
      search: 'spring',
      category: 'java',
      sort: 'price',
      order: 'asc',
      page: 1
    }
  });
}


**Change only one**


changeSort(sort: string) {
  this.router.navigate([], {
    queryParams: { sort, page: 1 },
    queryParamsHandling: 'merge'   // keeps search and category
  });
}


**Read all of them and load books**


ngOnInit() {
  this.route.queryParamMap
    .pipe(
      map(params => ({
        search: params.get('search') ?? '',
        category: params.get('category'),
        sort: params.get('sort') ?? 'title',
        order: params.get('order') ?? 'asc',
        page: Number(params.get('page') ?? 1)
      })),
      switchMap(filters => this.bookService.getBooks(filters))
    )
    .subscribe(books => this.books = books);
}



===============================================================================================================
97.  [Child Routes] When would Book Details need child routes?

"**Child routes** are routes nested inside another route. 
The parent component stays on screen, and the child component appears inside the parent's `<router-outlet>`. 
They're useful when several pages share the same layout or data.

In BookGallery, I already use this for the store and admin layouts. 
Book Details would need child routes when one book has **several sections, each with its own URL**:

| URL                 | What it shows |
|---                  |---            |
| `/books/42`         | Overview      |
| `/books/42/reviews` | Reviews       |
| `/books/42/authors` | Authors       |

The title, cover and price are common to all three, so they belong in the parent, `BookDetailComponent`. 
Only the section below changes.


{
  path: 'books/:id',
  component: BookDetailComponent,       // parent: common book details
  children: [
    { path: '', component: BookOverviewComponent },
    { path: 'reviews', component: BookReviewsComponent },
    { path: 'authors', component: BookAuthorsComponent }
  ]
}


This gives me three benefits. The parent loads the book only once, users can bookmark or share a particular section, 
and the Back button moves between sections.

Each child can read the book ID from the parent route:


const id = this.route.parent!.snapshot.paramMap.get('id');


A snapshot is enough if users can only switch sections. If they can jump from one book directly to another, 
I subscribe to `paramMap` instead.

If Book Details had only a title and a short description, I wouldn't add child routes, 
because one component would be enough."

======================================================================================================================================

98. [Lazy Loading] How would you lazy-load the Book feature?

app/
├── features/
│   ├── home/
│   ├── books/
│   ├── search/
│   ├── store/
│   │
│   └── admin/
│       ├── authors/
│       ├── books/
│       ├── categories/
│       ├── container/
│       ├── dashboard/
│       └── shared/
│
├── app.routes.ts
└── app.config.ts

**98. How would you lazy-load the Book feature?**

"**Lazy loading** means the browser downloads a feature's code only when it's needed, instead of at app startup. 
This makes the first screen load faster.

**Loading the Book feature**

Book has several pages, so I use **`loadChildren`**:


// app.routes.ts
{
  path: 'books',
  loadChildren: () =>
    import('./features/books/books.routes').then(m => m.BOOK_ROUTES)
}



// features/books/books.routes.ts
export const BOOK_ROUTES: Routes = [
  { path: '', component: BookGalleryComponent },        // /books
  {
    path: ':id',
    component: BookDetailComponent,                     // /books/42
    children: [
      { path: '', component: BookOverviewComponent },
      {
        path: 'reviews',                                // /books/42/reviews
        loadComponent: () =>
          import('./book-reviews.component').then(c => c.BookReviewsComponent)
      }
    ]
  }
];


On the first visit to `/books`, Angular downloads the gallery, detail and overview code.
 The reviews page is heavier, say, and not everyone opens it, so it loads separately.

**Loading the search page**

Search is a single page with no child routes, so it doesn't need its own route file. 
I use **`loadComponent`** to load the component directly:


// app.routes.ts
{
  path: 'search',
  loadComponent: () =>
    import('./features/search/search.component').then(c => c.SearchComponent)
}


When the app starts, the search code isn't downloaded. 
When a user visits `/search` for the first time, the `import()` fetches it, 
and `.then()` picks `SearchComponent` from that file for Angular to display. Later visits reuse the downloaded code, 
and users who never search never download it.

**Verifying it**

I run `ng build` and check that the output lists separate lazy chunks."

================================================================================================================

99.  [CanActivate] How would you protect Add/Edit Book?

"**`canActivate`** is a route guard: a function that runs before a page opens and decides whether the user may enter. 
It can **allow** the page, **block** it or **redirect** the user.

In BookGallery, everyone can browse books, but only an **admin or librarian** should add or edit them.

First, my auth service knows who is logged in:


export type Role = 'ADMIN' | 'LIBRARIAN' | 'CUSTOMER';

@Injectable({ providedIn: 'root' })
export class AuthService {
  isLoggedIn = false;
  role: Role | null = null;   // set after login

  hasRole(...allowed: Role[]): boolean {
    return this.role !== null && allowed.includes(this.role);
  }
}


Then I write one reusable guard that accepts the allowed roles:


export const roleGuard = (...roles: Role[]): CanActivateFn => (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn) {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url }
    });
  }

  return auth.hasRole(...roles) || router.createUrlTree(['/forbidden']);
};


I attach it to the Add and Edit routes under admin:


{
  path: 'admin',
  component: AdminContainerComponent,
  children: [
    {
      path: 'books/add-book',
      component: AddBookComponent,
      canActivate: [roleGuard('ADMIN', 'LIBRARIAN')]
    },
    {
      path: 'books/:bookId/edit-book',
      component: EditBookComponent,
      canActivate: [roleGuard('ADMIN', 'LIBRARIAN')]
    }
  ]
}


Suppose a librarian who isn't logged in opens `/admin/books/101/edit-book`. 
The guard sends them to login and remembers that address. After login, I take them back:


const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/books';
this.router.navigateByUrl(returnUrl);


A customer who tries the same URL goes to `/forbidden`.

Finally, a guard only controls the browser. Someone can call the API directly, so **Spring Boot must check the role too**."

========================================================================================================================
**100. When would you use `canActivateChild` for Admin routes?**

"**`canActivateChild`** is a guard I put on a **parent route** to check access to its **child routes**.

In BookGallery, the admin area has several pages: dashboard, books, add book, edit book and categories. 
I add the guard once on the admin parent:


{
  path: 'admin',
  component: AdminContainerComponent,
  canActivateChild: [adminChildGuard],
  children: [
    { path: 'dashboard', component: DashboardPageComponent },
    { path: 'books', component: BooksPageComponent },
    { path: 'books/add-book', component: AddBookComponent },
    { path: 'books/:bookId/edit-book', component: EditBookComponent },
    { path: 'categories', component: CategoriesComponent,
      data: { roles: ['ADMIN'] } }
  ]
}


By default, admins and librarians can enter. A stricter page, such as categories, lists its own roles in `data`:


export const adminChildGuard: CanActivateChildFn = (childRoute, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn) {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url }
    });
  }

  const roles: Role[] = childRoute.data['roles'] ?? ['ADMIN', 'LIBRARIAN'];

  return auth.hasRole(...roles) || router.createUrlTree(['/forbidden']);
};


**How it differs from `canActivate`**

`canActivate` protects **the route it is placed on**. `canActivateChild` protects **the children of that route**.

| | `canActivate` | `canActivateChild` |
|---|---|---|
| Protects | That route | Its child routes |
| On the admin parent, checks | When entering the admin area | When opening each admin page |
| Best for | One page or one entry check | Several pages with shared protection |

For example, with only `canActivate` on the parent:


{ path: 'admin', canActivate: [roleGuard('ADMIN', 'LIBRARIAN')], children: [ /* pages */ ] }


A librarian passes the check while entering `/admin/books`. Moving to `/admin/categories` doesn't run the parent's check again, 
so it can't apply the admin-only rule. `canActivateChild` can.

So I use `canActivate` for a single protected page and `canActivateChild` for a whole section like admin.

Finally, guards only control the browser, so **Spring Boot also checks the role** on every admin API."

=====================================================================================================================
**101. How would you prevent losing unsaved Book changes?**

"I'd use **`canDeactivate`**, a guard that runs when the user tries to **leave** a page. 
`canActivate` asks whether you can enter; `canDeactivate` asks whether you can leave.

In BookGallery, suppose a librarian changes the title of book 101 and then accidentally clicks Dashboard. 
Without protection, the change is lost.

First, I write a small reusable guard. It asks the component whether leaving is safe:


export interface CanLeave {
  canLeave(): boolean | Observable<boolean>;
}

export const unsavedChangesGuard: CanDeactivateFn<CanLeave> =
  component => component.canLeave();


I attach it to the Edit Book route under admin:


{
  path: 'books/:bookId/edit-book',
  component: EditBookComponent,
  canDeactivate: [unsavedChangesGuard]
}


In `EditBookComponent`, which implements `CanLeave`, I check whether the form has changed:


canLeave(): boolean {
  return !this.form.dirty || confirm('Discard your unsaved changes?');
}


If nothing changed, the user leaves freely. Otherwise, **Cancel** keeps them on the page and **OK** discards the changes.

After saving, I mark the form as clean **before** navigating, so the guard doesn't ask again:


save(): void {
  if (this.form.invalid) return;

  const bookId = Number(this.route.snapshot.paramMap.get('bookId'));

  this.bookService.updateBook(bookId, this.form.getRawValue())
    .subscribe(() => {
      this.form.markAsPristine();
      this.router.navigate(['/admin/books']);
    });
}


If the save fails, the form stays dirty, so the changes are still protected.

The guard doesn't cover refreshing or closing the tab, so I also add the browser's warning:


@HostListener('window:beforeunload', ['$event'])
onBeforeUnload(event: BeforeUnloadEvent): void {
  if (this.form.dirty) {
    event.preventDefault();
  }
}


In a real app, I'd replace `confirm()` with our own dialog that returns an `Observable<boolean>`. The guard wouldn't need to change."

---

**Fix in your notes:** read `bookId`, not `id`, to match your route. With `id`, `Number(null)` gives `0`, 
so you'd try to update the wrong book.
================================================================================================================
**102. When would you use `canMatch` instead of `canActivate`?**

"**`canMatch`** decides whether a route should be **considered at all**. If it returns `false`, 
Angular skips that route and tries the next one. 
**`canActivate`** runs after the route is selected and decides whether the user can open it.

Both can use a simple role check. Here is mine for `canMatch`:


export const roleMatch = (...roles: Role[]): CanMatchFn => () =>
  inject(AuthService).hasRole(...roles);


**Example 1: Keeping admin code from customers**


{
  path: 'admin',
  canMatch: [roleMatch('ADMIN', 'LIBRARIAN')],
  loadChildren: () =>
    import('./features/admin/admin.routes').then(m => m.ADMIN_ROUTES)
}


| Who opens `/admin/books` | What happens |
|---|---|
| Librarian | Route matches, admin code loads |
| Customer | Route is skipped, code doesn't load, Not Found appears |

**Example 2: One URL, different pages**


{ path: 'dashboard', canMatch: [roleMatch('ADMIN')],
  component: AdminDashboardComponent },
{ path: 'dashboard', canMatch: [roleMatch('LIBRARIAN')],
  component: LibrarianDashboardComponent },
{ path: 'dashboard', canMatch: [roleMatch('CUSTOMER')],
  component: CustomerDashboardComponent }


An admin opening `/dashboard` sees the admin dashboard. 
For a librarian, Angular skips the first route and picks the second. A customer gets the third.

**Example 3: Trying a new page with some users**

Suppose only admins should see a new search page first:


{ path: 'search', canMatch: [roleMatch('ADMIN')],
  component: NewSearchComponent },
{ path: 'search', component: SearchComponent }


Admins get the new page. Everyone else gets the current one, at the same URL.

**Example 4: When `canActivate` is better**


{
  path: 'books/add-book',
  component: AddBookComponent,
  canActivate: [roleGuard('ADMIN', 'LIBRARIAN')]
}


This goes under the admin routes. If I had a stricter rule for one page, 
`canActivate` can send the user to `/forbidden` and explain that access is denied.

So my rule is: **`canMatch` to choose a route, `canActivate` to block entry.**

These checks run in the browser, so **Spring Boot still checks the role** on every admin API."
========================================================================================================================
# Q103. [Route Resolver] When would you resolve Book Details before navigation?

## 1. What is a route resolver?

A resolver is a function that **loads data before the page opens**. Angular waits for the data to arrive, and only then shows the page.

**Analogy:** A restaurant brings your food **before** you sit down, so you never stare at an empty table. 
A resolver fetches the book **before** the Book Details page appears.

## 2. The problem without a resolver

You load the book in `ngOnInit`:


1. User clicks a book
2. Book Details page opens immediately (empty)
3. API call runs...
4. Data arrives, page fills in


The user sees an **empty page or flicker**. If the book doesn't exist (404), they first see the empty page and **then** an error.

## 3. The solution with a resolver


1. User clicks a book
2. Angular runs the resolver (API call), the user stays on the old page
3. Data arrives
4. Book Details page opens already filled ✅


If the book doesn't exist, the user is sent to a Not Found page and **never sees an empty Book Details page**.

## 4. When I would use it for Book Details

- The page **cannot show anything useful** without the book.
- You want to handle **404 before** the page opens.
- You want the component code simple: it just reads the data and never worries about loading.

## 5. Complete code ( only, no Signals)

### `book.model.ts`

ts
export interface Book {
  id: number;
  title: string;
  author: string;
  price: number;
}


### `book.service.ts`

ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Book } from './book.model';

@Injectable({ providedIn: 'root' })
export class BookService {
  private http = inject(HttpClient);

  getBook(id: number): Observable<Book> {
    return this.http.get<Book>(`/api/books/${id}`);
  }
}


### `book.resolver.ts` (the resolver)

ts
import { inject } from '@angular/core';
import { ResolveFn, Router } from '@angular/router';
import { EMPTY, catchError } from 'rxjs';
import { Book } from './book.model';
import { BookService } from './book.service';

export const bookResolver: ResolveFn<Book> = route => {
  const bookService = inject(BookService);
  const router = inject(Router);

  // Read :id from the URL (/books/5 -> 5)
  const id = Number(route.paramMap.get('id'));

  return bookService.getBook(id).pipe(
    catchError(() => {
      // Book not found or API failed -> go to Not Found page
      router.navigate(['/not-found']);
      return EMPTY;   // EMPTY cancels the original navigation
    })
  );
};


### `app.routes.ts` (attach it with `resolve`)

ts
import { Routes } from '@angular/router';
import { bookResolver } from './book.resolver';
import { BookDetailsComponent } from './book-details.component';
import { NotFoundComponent } from './not-found.component';

export const routes: Routes = [
  {
    path: 'books/:id',
    component: BookDetailsComponent,
    resolve: { book: bookResolver }     // "book" is the key the component reads
  },
  { path: 'not-found', component: NotFoundComponent }
];


### `book-details.component.ts` (reads the resolved data)

ts
import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { Book } from './book.model';

@Component({
  selector: 'app-book-details',
  standalone: true,
  template: `` // your own HTML goes here
})
export class BookDetailsComponent {
  private route = inject(ActivatedRoute);

  book!: Book;

  constructor() {
    // The book is ALREADY loaded when this component is created.
    // No loading flag, no API call, no null checks.
    this.route.data.pipe(takeUntilDestroyed()).subscribe(data => {
      this.book = data['book'];
    });
  }
}


## 6. Step-by-step: what happens

**Book exists (`/books/5`):**


1. User clicks book 5
2. Resolver calls GET /api/books/5
3. Book arrives → Angular opens BookDetailsComponent
4. Component reads data['book'] → page shows the full book immediately


**Book does not exist (`/books/999`):**


1. User clicks book 999
2. Resolver calls GET /api/books/999 → 404 error
3. catchError → router.navigate(['/not-found'])
4. Not Found page opens. Book Details never appeared.


## 7. Resolver vs loading in `ngOnInit`

| | Resolver | Load in `ngOnInit` |
|---|---|---|
| Page opens 			| **After** data arrives 				| **Before** data arrives |
| Empty page or flicker | No | Yes (unless you add a spinner) 	|
| 404 handling 			| Before the page shows 				| After the page shows |
| Component code 		| Simple, just reads data 				| Needs loading and error state |
| While waiting 		| User stays on the **old page** 		| User sees the new page with a spinner |

## 8. When NOT to use a resolver

If the API is **slow**, the user clicks and **nothing seems to happen** until the data arrives, 
because they stay on the old page. For slow calls, 
it is better to open the page and show a spinner (`ngOnInit` approach), or show a global loading bar using router events.

Use a resolver when the call is **fast and the page needs the data to make sense**, like a single Book Details call.

## 9. One detail to remember

The same component is reused when the URL changes from `/books/1` to `/books/2`. 
That is why the component **subscribes to `route.data`** instead of reading `route.snapshot.data` once. 
The subscription updates `book` each time the resolver finishes.

## 10. Interview answer (30 seconds)

> "A route resolver is a function that loads data before a route activates. 
Angular waits for it to finish, then opens the component with the data already available. 
For Book Details I would use a resolver so the page never appears empty or flickers, 
and so a missing book (404) can be handled before the page shows, by redirecting to a Not Found page. 
The component simply reads the data from `route.data`. I avoid resolvers for slow APIs, 
because the user stays on the old page with no feedback. In that case I load the data in the component and show a spinner."

Would you like #104 (Route Data) next?


==============================================================================================================================
104. [Route Data] How would you pass metadata to Admin routes?

**Route data** is a static object attached to a route with the `data` property. Use it for fixed metadata such as page title, 
required role, or breadcrumb label. 
It does not change per visit, which is different from route params.

**1. Add `data` to the admin routes**


// admin/admin.routes.ts
export const ADMIN_ROUTES: Routes = [
  {
    path: 'books/new',
    component: BookFormComponent,
    data: { title: 'Add Book', roles: ['ADMIN'], breadcrumb: 'New Book' }
  },
  {
    path: 'books/:id/edit',
    component: BookFormComponent,
    data: { title: 'Edit Book', roles: ['ADMIN', 'EDITOR'], breadcrumb: 'Edit Book' }
  }
];


**2. Read it in a component**


export class BookFormComponent implements OnInit {
  title = '';

  constructor(private route: ActivatedRoute) {}

  ngOnInit() {
    this.route.data.subscribe(data => this.title = data['title']);
  }
}


**3. Read it in a guard (the most common use)**

The guard checks the roles listed in the route's data, so one guard works for every route.


export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const allowed: string[] = route.data['roles'] ?? [];

  return allowed.includes(auth.role())
    ? true
    : router.createUrlTree(['/books']);
};


Attach it once to the parent:


{
  path: 'admin',
  canActivate: [roleGuard],
  data: { roles: ['ADMIN'] },
  loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES)
}


**4. Page title without code**

Angular has a built-in `title` property on routes:


{ path: 'books/new', component: BookFormComponent, title: 'Add Book' }


It sets the browser tab title automatically.

**Key points**

- **Static only:** `data` is fixed at build time. For values loaded from an API, use a `resolve`.
- **Inheritance:** child routes inherit parent `data` only when the parent has an empty path or a componentless route, or when you set `paramsInheritanceStrategy: 'always'`.
- **Typed access:** `data['roles']` is untyped, so define an interface or constants for the keys to avoid typos.

**Short answer**

"I attach metadata with the `data` property on the route, for example `data: { roles: ['ADMIN'], title: 'Add Book' }`. 
A guard reads it from `route.data` to decide access, and components read it from `ActivatedRoute.data`. It is for static values; 
for dynamic values I use a resolver."

=============================================================================================================
105. [Route-level Providers] Why might BookGallery need them?
**Route-level providers** are services declared in a route's `providers` array. Angular creates them when the route is first activated, in an injector that belongs to that route and its children, not in the app-wide root injector.


{
  path: 'books',
  providers: [BookService, BookFilterStore],
  children: [
    { path: '', component: BookGalleryComponent },
    { path: ':id', component: BookDetailComponent }
  ]
}


**Why BookGallery might need them**

1. **Scoped state.** A `BookFilterStore` holding search, category and sort should exist only while the user is in the Books area. With route-level providers, the state lives with the feature and is cleaned up when the route's injector is destroyed (for lazy routes, it stays for the app's life, but it is still isolated from other features).

2. **Lazy loading.** Services provided on a lazy route are bundled into that route's chunk. The root bundle stays small, and the service is created only when the user first visits `/books`.

3. **Sharing within the feature only.** The gallery, the detail page and their children all get the same `BookService` instance. Unrelated features such as Admin cannot accidentally depend on it.

4. **Different configuration per area.** The same class can behave differently in different routes.


{
  path: 'books',
  providers: [{ provide: PAGE_SIZE, useValue: 12 }]
},
{
  path: 'admin',
  providers: [{ provide: PAGE_SIZE, useValue: 50 }]
}


5. **Easier testing and replacement.** You can swap a service for one route (a mock or a different implementation) without touching the rest of the app.

**Compare with `providedIn: 'root'`**

| | `providedIn: 'root'` | Route-level `providers` |
|---|---|---|
| Instance | one for the whole app | one per route injector |
| Created | when first injected | when the route is first activated |
| In bundle | main (or where used) | the lazy route's chunk |
| Best for | app-wide services (auth, http wrappers) | feature-specific services and state |

**Short answer**

"BookGallery may need route-level providers so services like `BookService` or a filter store are scoped to the Books feature. 
They are created only when the route is first activated, live in the lazy chunk, are shared by the gallery and detail pages, 
and stay isolated from other features. I would keep truly global services, like auth, as `providedIn: 'root'`."

=============================================================================================================================
106. [Router Events] How would you track navigation/loading?



==================================================================================================================
107. [Preloading] When would you preload the Books feature?

**Preloading** means downloading a lazy-loaded chunk in the background, after the app has started, before the user clicks to it. The first page stays fast, and later navigation feels instant.

**When to preload the Books feature**

- **It is the main feature.** Almost every visitor goes from the home page to `/books`, so downloading it early costs little and saves a wait.
- **The chunk is large.** A big chunk causes a visible delay on the first click.
- **Users are on good connections.** Preloading uses bandwidth, so it suits Wi-Fi or desktop more than slow mobile data.
- **The user is likely to go there next**, such as a login page where Books is always the next stop.

**When not to preload**

- Rarely used areas like Admin. Most users never need them.
- Very small chunks, where lazy loading already feels instant.
- Slow or metered connections.

**1. Preload everything**


// app.config.ts
provideRouter(routes, withPreloading(PreloadAllModules))


The app loads first. Then every lazy chunk downloads in the background.

**2. Preload only chosen routes (custom strategy)**

Mark the route:


{
  path: 'books',
  data: { preload: true },
  loadChildren: () => import('./books/books.routes').then(m => m.BOOK_ROUTES)
},
{
  path: 'admin',
  loadChildren: () => import('./admin/admin.routes').then(m => m.ADMIN_ROUTES)
}


Write the strategy:


@Injectable({ providedIn: 'root' })
export class SelectivePreloadStrategy implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<any>): Observable<any> {
    return route.data?.['preload'] ? load() : of(null);
  }
}


Register it:


provideRouter(routes, withPreloading(SelectivePreloadStrategy))


Now Books downloads in the background and Admin only downloads when visited.

**How it flows**

1. The user opens the app. Only the main bundle downloads.
2. After the first navigation finishes, the router preloads `books`.
3. The user clicks to `/books`. The chunk is already there, so it opens instantly.

**Key points**

- **Preloading starts after the initial navigation**, so it never slows the first page.
- **`canMatch` guards** can skip preloading for users who can't access a route.
- **Default is no preloading.** Lazy chunks download only on first visit.

**Short answer**

"I would preload Books because it is the main feature most users open next, 
so downloading it in the background makes the first click instant without slowing the first page. 
I'd use `PreloadAllModules` for a small app, or a custom strategy with `data: { preload: true }` 
so only Books is preloaded and rarely used areas like Admin stay lazy."


=====================================================================================


