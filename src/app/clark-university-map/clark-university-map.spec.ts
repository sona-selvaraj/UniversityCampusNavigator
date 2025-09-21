import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ClarkUniversityMap } from './clark-university-map';

describe('ClarkUniversityMap', () => {
  let component: ClarkUniversityMap;
  let fixture: ComponentFixture<ClarkUniversityMap>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClarkUniversityMap]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ClarkUniversityMap);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
