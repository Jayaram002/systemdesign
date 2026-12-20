import {test,expect} from '@playwright/test';
test('search, bookmark, note and completion survive reload',async({page})=>{
 await page.goto('/');await expect(page.getByRole('heading',{name:/Build systems/})).toBeVisible();
 await page.getByRole('button',{name:'Search concepts'}).click();
 await page.getByPlaceholder(/Try ‘sharding’/).fill('Client-server');
 await page.getByRole('dialog').getByRole('link').first().click();
 await page.getByRole('button',{name:'Mark complete'}).click();
 await page.getByRole('button',{name:'Bookmark',exact:true}).click();
 await page.getByRole('textbox',{name:'My notes'}).fill('A concrete trade-off.');
 await page.reload();
 await expect(page.getByRole('button',{name:'Completed'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Bookmarked'})).toBeVisible();
 await expect(page.getByRole('textbox',{name:'My notes'})).toHaveValue('A concrete trade-off.');
});
test('quiz, roadmaps and tutor usable without keys',async({page})=>{
 await page.goto('/#assessments');await page.getByRole('button',{name:'Scenario drills'}).click();
 await page.getByText('A cache with TTL',{exact:true}).click();await page.getByRole('button',{name:'Check answer'}).click();
 await expect(page.getByText(/Correct\. A shared cache/)).toBeVisible();
 await page.getByRole('link',{name:'Learning Roadmap'}).click();await page.getByRole('button',{name:'60 days'}).click();
 await expect(page.getByRole('heading',{name:'Interview builder'})).toBeVisible();
 await page.getByRole('link',{name:'System Design Tutor'}).click();
 await page.route('**/api/tutor',r=>r.fulfill({status:503,contentType:'application/json',body:'{}'}));
 await page.getByRole('textbox',{name:'Message'}).fill('Explain Cache-aside');
 await page.getByRole('button',{name:'Send',exact:true}).click();
 await expect(page.getByText('Tutor · built-in guidance')).toBeVisible();
});
test('case library and complete a mock interview',async({page})=>{
 await page.goto('/#interviews/HLD');await expect(page.getByText('50 case studies')).toBeVisible();
 await page.getByRole('textbox',{name:'Find a case'}).fill('URL shortener');
 await page.getByRole('link',{name:/URL shortener/}).click();
 await page.getByRole('link',{name:'Practise in mock interview'}).click();
 await page.getByRole('button',{name:'Begin interview'}).click();
 for(let i=0;i<5;i++){await page.getByRole('textbox',{name:'Your answer'}).fill('The API has a database, batch queue, capacity of 500 rps, bounded retry and idempotency keys. Compare cache cost and latency. Authorize each request.');await page.getByRole('button',{name:i===4?'Finish and score':'Next round'}).click();}
 await expect(page.getByRole('heading',{name:'Performance report'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Download report'})).toBeVisible();
});
test('mobile navigation and theme',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.getByRole('button',{name:'Open navigation'}).click();
 await page.getByRole('link',{name:'Curriculum',exact:true}).click();
 await expect(page.getByRole('heading',{name:'System design curriculum'})).toBeVisible();
 await page.getByRole('button',{name:'Switch to light theme'}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('lab changes shard routing and starts a real WebGL canvas when supported',async({page})=>{
 await page.goto('/#lab/sharding');
 await page.getByRole('button',{name:'2D',exact:true}).click();
 await expect(page.getByLabel('Interactive 2D architecture diagram')).toBeVisible();
 await page.getByLabel('Shard key').selectOption('region');
 await page.getByRole('button',{name:'Insert 24 records'}).click();
 await expect(page.getByRole('region',{name:'Simulation estimates'})).toBeVisible();
 if(await page.getByRole('button',{name:'3D',exact:true}).isEnabled()){
  await page.getByRole('button',{name:'3D',exact:true}).click();
  await expect(page.locator('canvas').first()).toBeVisible();
 }
 await page.getByRole('button',{name:'Step forward'}).click();
 await page.goto('/#lab/cap');
 await page.getByRole('button',{name:'Partition network'}).click();
 await expect(page.getByRole('button',{name:'Restore network link'})).toBeVisible();
});
test('playground saves and reopens a custom architecture',async({page})=>{
 await page.goto('/#playground');
 await page.getByLabel('Architecture name').fill('Scenario A');
 await page.getByRole('button',{name:'Save',exact:true}).click();
 await page.getByRole('button',{name:'Saved (1)',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Saved architectures'})).toBeVisible();
 await expect(page.getByText('Scenario A',{exact:true})).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:'Saved (1)',exact:true}).click();
 await page.getByRole('button',{name:'Open',exact:true}).click();
 await expect(page.getByLabel('Architecture name')).toHaveValue('Scenario A');
});
