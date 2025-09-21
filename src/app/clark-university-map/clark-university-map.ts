import { Component, OnInit, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

// ArcGIS interfaces
interface ArcGISMap {
  new(properties?: any): any;
}

interface ArcGISMapView {
  new(properties?: any): any;
}

// Data interfaces
interface Location {
  id: string;
  name: string;
  category: 'academic' | 'administrative' | 'residential' | 'dining' | 'recreational' | 'parking' | 'medical' | 'library' | 'other';
  subcategory?: string;
  coordinates: [number, number]; // [longitude, latitude]
  address?: string;
  description?: string;
  facilities?: string[];
  hours?: string;
  capacity?: number;
  accessibility?: boolean;
  imageUrl?: string;
  website?: string;
  phone?: string;
  floors?: FloorPlan[];
}

interface FloorPlan {
  floor: number;
  name: string;
  rooms: Room[];
  amenities: Amenity[];
  mapImageUrl?: string;
}

interface Room {
  id: string;
  number: string;
  name: string;
  type: 'classroom' | 'office' | 'lab' | 'meeting' | 'study' | 'restroom' | 'service';
  coordinates: { x: number; y: number }; // relative to floor plan
  capacity?: number;
  equipment?: string[];
  professor?: string;
  department?: string;
  availability?: string;
}

interface Amenity {
  id: string;
  name: string;
  type: 'elevator' | 'stairs' | 'restroom' | 'atm' | 'food' | 'printer' | 'wifi' | 'emergency';
  coordinates: { x: number; y: number };
  available24h?: boolean;
  accessibility?: boolean;
}

interface Professor {
  id: string;
  name: string;
  title: string;
  department: string;
  office: string;
  building: string;
  floor?: number;
  email?: string;
  phone?: string;
  researchAreas?: string[];
  officeHours?: string;
  imageUrl?: string;
  website?: string;
}

interface Department {
  id: string;
  name: string;
  building: string;
  floor?: number;
  chair: string;
  description: string;
  website?: string;
  phone?: string;
  email?: string;
  programs?: string[];
}

interface NavigationStep {
  instruction: string;
  distance?: number;
  landmark?: string;
}

@Component({
  selector: 'app-clark-university-map',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './clark-university-map.html',
  styleUrls: ['./clark-university-map.css']
})
export class ClarkUniversityMapComponent implements OnInit, AfterViewInit {
  @ViewChild('mapViewNode', { static: false }) private mapViewEl!: ElementRef;

  // ArcGIS variables
  private map: any;
  public view: any;
  private graphicsLayer: any;
  private routeLayer: any;
  private highlightLayer: any;

  // ArcGIS Classes (loaded dynamically)
  private Map: any;
  private MapView: any;
  private GraphicsLayer: any;
  private Graphic: any;
  private Point: any;
  private Polyline: any;
  private SimpleMarkerSymbol: any;
  private SimpleLineSymbol: any;
  private PopupTemplate: any;
  private RouteTask: any;
  private RouteParameters: any;
  private FeatureSet: any;

  // Data
  locations: Location[] = [];
  professors: Professor[] = [];
  departments: Department[] = [];
  
  // UI State
  currentView: 'map' | 'directory' | 'navigation' | 'indoor' = 'map';
  selectedLocation: Location | null = null;
  selectedProfessor: Professor | null = null;
  selectedCategory: string = 'all';
  searchTerm: string = '';
  sidebarCollapsed: boolean = false;
  
  // Navigation
  navigationMode: boolean = false;
  startLocation: Location | null = null;
  endLocation: Location | null = null;
  currentRoute: any = null;
  navigationSteps: NavigationStep[] = [];
  
  // Indoor mapping
  indoorMode: boolean = false;
  selectedBuilding: Location | null = null;
  selectedFloor: number = 1;
  floorPlan: FloorPlan | null = null;
  
  // Filtered data
  filteredLocations: Location[] = [];
  filteredProfessors: Professor[] = [];
  
  // App state
  loading: boolean = true;
  error: string = '';
  arcgisAvailable: boolean = false;

  // Category configurations
  categoryConfig = {
    'academic': { color: [52, 152, 219], icon: '🏫', name: 'Academic Buildings' },
    'administrative': { color: [155, 89, 182], icon: '🏛️', name: 'Administrative' },
    'residential': { color: [46, 204, 113], icon: '🏠', name: 'Residential' },
    'dining': { color: [230, 126, 34], icon: '🍽️', name: 'Dining' },
    'recreational': { color: [241, 196, 15], icon: '⚽', name: 'Recreation' },
    'parking': { color: [149, 165, 166], icon: '🅿️', name: 'Parking' },
    'medical': { color: [231, 76, 60], icon: '🏥', name: 'Medical' },
    'library': { color: [142, 68, 173], icon: '📚', name: 'Library' },
    'other': { color: [127, 140, 141], icon: '📍', name: 'Other' }
  };

  constructor(private http: HttpClient) {}

  async ngOnInit(): Promise<void> {
    try {
      console.log('🚀 Starting campus navigator initialization...');
      
      // Load ArcGIS modules first
      console.log('📦 Loading ArcGIS modules...');
      await this.loadArcGISModules();
      console.log('✅ ArcGIS modules loaded, available:', this.arcgisAvailable);
      
      // Load campus data
      console.log('📍 Loading campus data...');
      await this.loadCampusData();
      console.log('✅ Campus data loaded:', this.locations.length, 'locations');
      
      // Filter locations
      console.log('🔍 Filtering locations...');
      this.filterLocations();
      console.log('✅ Locations filtered:', this.filteredLocations.length, 'visible');
      
      console.log('🎉 Campus navigator initialization complete!');
    } catch (error) {
      this.error = `Failed to initialize campus navigator: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error('❌ Initialization error:', error);
      
      // Provide fallback functionality even if ArcGIS fails
      if (!this.arcgisAvailable) {
        console.warn('⚠️ ArcGIS not available, running in fallback mode');
        this.error = 'Map functionality unavailable. Directory and search still work.';
      }
    } finally {
      this.loading = false;
      console.log('✅ Loading state cleared');
    }
  }

  async ngAfterViewInit(): Promise<void> {
    console.log('🗺️ ngAfterViewInit called');
    console.log('ArcGIS available:', this.arcgisAvailable);
    console.log('Map element:', this.mapViewEl?.nativeElement);
    
    // If ArcGIS is already available and we have the map element, initialize now
    if (this.arcgisAvailable && this.mapViewEl?.nativeElement) {
      try {
        console.log('🚀 Initializing map from ngAfterViewInit...');
        await this.initializeMap();
        console.log('✅ Map initialization complete');
      } catch (error) {
        console.error('❌ Map initialization failed:', error);
        console.warn('⚠️ Continuing without map visualization');
      }
    } else {
      console.log('⚠️ Map initialization deferred:', {
        arcgisAvailable: this.arcgisAvailable,
        hasMapElement: !!this.mapViewEl?.nativeElement
      });
      
      // Set up a check to initialize map once both conditions are met
      this.checkAndInitializeMap();
    }
  }

  // Debug method - add this temporarily
  public debugMapElement(): void {
    console.log('=== DEBUG MAP ELEMENT ===');
    console.log('ViewChild mapViewEl:', this.mapViewEl);
    console.log('Native element:', this.mapViewEl?.nativeElement);
    console.log('Document query:', document.querySelector('[mapViewNode]'));
    console.log('Document query alt:', document.querySelector('.map-view'));
    console.log('========================');
  }

  private checkAndInitializeMap(): void {
    // Check every 100ms if both ArcGIS and map element are ready
    const checkInterval = setInterval(() => {
      if (this.arcgisAvailable && this.mapViewEl?.nativeElement && !this.view) {
        console.log('🎯 Both ArcGIS and map element ready, initializing...');
        clearInterval(checkInterval);
        this.initializeMap().catch(error => {
          console.error('❌ Deferred map initialization failed:', error);
        });
      }
    }, 100);

    // Stop checking after 10 seconds
    setTimeout(() => {
      clearInterval(checkInterval);
      console.log('⏰ Map initialization check timeout');
    }, 10000);
  }

  private async loadArcGISModules(): Promise<void> {
    try {
      console.log('🔧 Attempting to load ArcGIS modules...');
      
      // Check if we're in a browser environment
      if (typeof window === 'undefined') {
        throw new Error('Not running in browser environment');
      }

      const [
        { default: Map },
        { default: MapView },
        { default: GraphicsLayer },
        { default: Graphic },
        { default: Point },
        { default: Polyline },
        { default: SimpleMarkerSymbol },
        { default: SimpleLineSymbol },
        { default: PopupTemplate }
      ] = await Promise.all([
        import('@arcgis/core/Map').catch(err => { 
          console.warn('Failed to load Map:', err); 
          throw err; 
        }),
        import('@arcgis/core/views/MapView').catch(err => { 
          console.warn('Failed to load MapView:', err); 
          throw err; 
        }),
        import('@arcgis/core/layers/GraphicsLayer').catch(err => { 
          console.warn('Failed to load GraphicsLayer:', err); 
          throw err; 
        }),
        import('@arcgis/core/Graphic').catch(err => { 
          console.warn('Failed to load Graphic:', err); 
          throw err; 
        }),
        import('@arcgis/core/geometry/Point').catch(err => { 
          console.warn('Failed to load Point:', err); 
          throw err; 
        }),
        import('@arcgis/core/geometry/Polyline').catch(err => { 
          console.warn('Failed to load Polyline:', err); 
          throw err; 
        }),
        import('@arcgis/core/symbols/SimpleMarkerSymbol').catch(err => { 
          console.warn('Failed to load SimpleMarkerSymbol:', err); 
          throw err; 
        }),
        import('@arcgis/core/symbols/SimpleLineSymbol').catch(err => { 
          console.warn('Failed to load SimpleLineSymbol:', err); 
          throw err; 
        }),
        import('@arcgis/core/PopupTemplate').catch(err => { 
          console.warn('Failed to load PopupTemplate:', err); 
          throw err; 
        })
      ]);

      this.Map = Map;
      this.MapView = MapView;
      this.GraphicsLayer = GraphicsLayer;
      this.Graphic = Graphic;
      this.Point = Point;
      this.Polyline = Polyline;
      this.SimpleMarkerSymbol = SimpleMarkerSymbol;
      this.SimpleLineSymbol = SimpleLineSymbol;
      this.PopupTemplate = PopupTemplate;

      // Initialize routing classes as null - they'll be loaded when needed
      this.RouteTask = null;
      this.RouteParameters = null;
      this.FeatureSet = null;

      this.arcgisAvailable = true;
      console.log('✅ ArcGIS modules loaded successfully');
      
      // Try to initialize map now if the view is ready
      if (this.mapViewEl?.nativeElement) {
        console.log('🗺️ Map element is ready, initializing map...');
        await this.initializeMap();
      }
    } catch (error) {
      console.warn('❌ ArcGIS modules failed to load:', error);
      console.warn('📱 This might be normal if ArcGIS SDK is not installed');
      this.arcgisAvailable = false;
      
      // Don't throw error - allow app to continue without map
      console.log('🔄 Continuing without ArcGIS map functionality...');
    }
  }

  private async loadCampusData(): Promise<void> {
    try {
      console.log('📍 Loading campus data...');
      
      // Sample Clark University campus locations
      this.locations = [
        {
          id: 'academic-center',
          name: 'Academic Center',
          category: 'academic',
          coordinates: [-71.8242, 42.2506],
          address: '950 Main St, Worcester, MA 01610',
          description: 'Main academic hub with classrooms, lecture halls, and administrative offices.',
          facilities: ['Classrooms', 'Computer Labs', 'Study Spaces', 'Administrative Offices'],
          hours: 'Mon-Fri: 7:00 AM - 11:00 PM, Weekends: 8:00 AM - 10:00 PM',
          accessibility: true,
          floors: [
            {
              floor: 1,
              name: 'Ground Floor',
              rooms: [
                { id: 'AC101', number: '101', name: 'Main Lobby', type: 'service', coordinates: { x: 400, y: 300 } },
                { id: 'AC102', number: '102', name: 'Lecture Hall A', type: 'classroom', coordinates: { x: 200, y: 200 }, capacity: 150 },
                { id: 'AC103', number: '103', name: 'Computer Lab 1', type: 'lab', coordinates: { x: 600, y: 200 }, capacity: 30, equipment: ['Windows PCs', 'Software Development Tools'] }
              ],
              amenities: [
                { id: 'AC1-elevator', name: 'Elevator', type: 'elevator', coordinates: { x: 450, y: 300 }, accessibility: true },
                { id: 'AC1-restroom', name: 'Restrooms', type: 'restroom', coordinates: { x: 150, y: 400 }, accessibility: true }
              ]
            }
          ]
        },
        {
          id: 'jefferson-academic',
          name: 'Jefferson Academic Center',
          category: 'academic',
          subcategory: 'STEM',
          coordinates: [-71.8245, 42.2508],
          address: '950 Main St, Worcester, MA 01610',
          description: 'State-of-the-art STEM facility housing Computer Science, Mathematics, and Physics departments.',
          facilities: ['Research Labs', 'Computer Centers', 'Faculty Offices', 'Study Rooms'],
          hours: '24/7 with card access',
          accessibility: true,
          floors: [
            {
              floor: 1,
              name: 'Ground Floor',
              rooms: [
                { id: 'JAC101', number: '101', name: 'Physics Lab', type: 'lab', coordinates: { x: 300, y: 150 }, capacity: 24 },
                { id: 'JAC102', number: '102', name: 'Lecture Hall', type: 'classroom', coordinates: { x: 500, y: 200 }, capacity: 80 }
              ],
              amenities: [
                { id: 'JAC1-elevator', name: 'Elevator', type: 'elevator', coordinates: { x: 400, y: 300 }, accessibility: true }
              ]
            },
            {
              floor: 2,
              name: 'Faculty Offices',
              rooms: [
                { id: 'JAC201', number: '201', name: 'Dr. Sarah Johnson', type: 'office', coordinates: { x: 200, y: 150 }, professor: 'Dr. Sarah Johnson', department: 'Computer Science' },
                { id: 'JAC202', number: '202', name: 'Prof. Michael Chen', type: 'office', coordinates: { x: 300, y: 150 }, professor: 'Prof. Michael Chen', department: 'Computer Science' }
              ],
              amenities: []
            }
          ]
        },
        {
          id: 'goddard-library',
          name: 'Robert Hutchings Goddard Library',
          category: 'library',
          coordinates: [-71.8243, 42.2507],
          address: '950 Main St, Worcester, MA 01610',
          description: 'Main university library with extensive collections, study spaces, and research facilities.',
          facilities: ['Books & Journals', 'Study Rooms', 'Computer Lab', 'Special Collections', 'Archives'],
          hours: 'Mon-Thu: 8:00 AM - 12:00 AM, Fri-Sat: 8:00 AM - 9:00 PM, Sun: 10:00 AM - 12:00 AM',
          accessibility: true,
          website: 'https://www2.clarku.edu/research/goddard/'
        },
        {
          id: 'dana-commons',
          name: 'Dana Commons',
          category: 'dining',
          coordinates: [-71.8240, 42.2505],
          address: '950 Main St, Worcester, MA 01610',
          description: 'Main dining facility and student center with multiple food options.',
          facilities: ['Dining Hall', 'Food Court', 'Coffee Shop', 'Student Lounges', 'Meeting Rooms'],
          hours: 'Daily: 7:00 AM - 11:00 PM',
          accessibility: true
        },
        {
          id: 'health-services',
          name: 'Health Services',
          category: 'medical',
          coordinates: [-71.8241, 42.2503],
          address: '950 Main St, Worcester, MA 01610',
          description: 'Campus health center providing medical services to students and staff.',
          facilities: ['Medical Clinic', 'Counseling Services', 'Pharmacy'],
          hours: 'Mon-Fri: 8:30 AM - 4:30 PM',
          phone: '(508) 793-7467',
          accessibility: true
        }
      ];

      // Sample professors data
      this.professors = [
        {
          id: 'sarah-johnson',
          name: 'Dr. Sarah Johnson',
          title: 'Professor',
          department: 'Computer Science',
          office: 'JAC201',
          building: 'Jefferson Academic Center',
          floor: 2,
          email: 'sjohnson@clarku.edu',
          phone: '(508) 793-7852',
          researchAreas: ['Machine Learning', 'Artificial Intelligence', 'Data Mining'],
          officeHours: 'Tue/Thu 2:00-4:00 PM',
          website: 'https://www.clarku.edu/faculty/sjohnson'
        },
        {
          id: 'michael-chen',
          name: 'Prof. Michael Chen',
          title: 'Associate Professor',
          department: 'Computer Science',
          office: 'JAC202',
          building: 'Jefferson Academic Center',
          floor: 2,
          email: 'mchen@clarku.edu',
          phone: '(508) 793-7853',
          researchAreas: ['Software Engineering', 'Web Development', 'Database Systems'],
          officeHours: 'Mon/Wed/Fri 10:00 AM-12:00 PM'
        }
      ];

      // Sample departments data
      this.departments = [
        {
          id: 'computer-science',
          name: 'Computer Science',
          building: 'Jefferson Academic Center',
          floor: 2,
          chair: 'Dr. Sarah Johnson',
          description: 'Leading-edge computing and software engineering programs with hands-on learning.',
          website: 'https://www.clarku.edu/departments/computer-science',
          phone: '(508) 793-7852',
          email: 'cs@clarku.edu',
          programs: ['BS Computer Science', 'MS Computer Science', 'Minor in Computer Science']
        }
      ];

      console.log('✅ Campus data loaded successfully:', {
        locations: this.locations.length,
        professors: this.professors.length,
        departments: this.departments.length
      });
      
    } catch (error) {
      console.error('❌ Failed to load campus data:', error);
      throw new Error(`Campus data loading failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async initializeMap(): Promise<void> {
    try {
      console.log('🗺️ Initializing map with element:', this.mapViewEl?.nativeElement);
      
      if (!this.mapViewEl?.nativeElement) {
        throw new Error('Map container element not found');
      }

      // Create map
      this.map = new this.Map({
        basemap: 'hybrid' // satellite imagery with labels
      });

      // Create map view
      this.view = new this.MapView({
        container: this.mapViewEl.nativeElement,
        map: this.map,
        center: [-71.8243, 42.2507], // Clark University center
        zoom: 17,
        constraints: {
          minZoom: 15,
          maxZoom: 20
        }
      });

      // Create graphics layers
      this.graphicsLayer = new this.GraphicsLayer({ title: 'Campus Locations' });
      this.routeLayer = new this.GraphicsLayer({ title: 'Navigation Route' });
      this.highlightLayer = new this.GraphicsLayer({ title: 'Highlights' });

      this.map.addMany([this.graphicsLayer, this.routeLayer, this.highlightLayer]);

      await this.view.when();
      console.log('✅ Map initialized successfully');

      // Add location markers now that map is ready
      this.addLocationMarkers();

      // Setup map interactions
      this.setupMapInteractions();

    } catch (error) {
      console.error('❌ Map initialization failed:', error);
      this.arcgisAvailable = false;
    }
  }

  private addLocationMarkers(): void {
    // Only add markers if map is available and initialized
    if (!this.arcgisAvailable || !this.graphicsLayer) {
      console.log('⚠️ Skipping marker addition - map not ready');
      return;
    }

    this.graphicsLayer.removeAll();

    this.filteredLocations.forEach(location => {
      const config = this.categoryConfig[location.category];
      
      const point = new this.Point({
        longitude: location.coordinates[0],
        latitude: location.coordinates[1]
      });

      const symbol = new this.SimpleMarkerSymbol({
        color: config.color,
        size: '16px',
        outline: {
          color: [255, 255, 255],
          width: 2
        }
      });

      const popupContent = this.createPopupContent(location);
      
      const popupTemplate = new this.PopupTemplate({
        title: location.name,
        content: popupContent
      });

      const graphic = new this.Graphic({
        geometry: point,
        symbol: symbol,
        attributes: { 
          locationId: location.id,
          name: location.name,
          category: location.category
        },
        popupTemplate: popupTemplate
      });

      this.graphicsLayer.add(graphic);
    });
  }

  private createPopupContent(location: Location): string {
    const config = this.categoryConfig[location.category];
    
    return `
      <div class="popup-content">
        <div class="popup-header">
          <span class="category-icon">${config.icon}</span>
          <span class="category-name">${config.name}</span>
        </div>
        
        ${location.description ? `<p class="description">${location.description}</p>` : ''}
        
        <div class="info-section">
          ${location.address ? `<div class="info-item"><strong>Address:</strong> ${location.address}</div>` : ''}
          ${location.hours ? `<div class="info-item"><strong>Hours:</strong> ${location.hours}</div>` : ''}
          ${location.phone ? `<div class="info-item"><strong>Phone:</strong> <a href="tel:${location.phone}">${location.phone}</a></div>` : ''}
          ${location.capacity ? `<div class="info-item"><strong>Capacity:</strong> ${location.capacity}</div>` : ''}
          ${location.accessibility ? `<div class="info-item accessibility"><strong>♿ Accessible</strong></div>` : ''}
        </div>

        ${location.facilities && location.facilities.length > 0 ? `
          <div class="facilities-section">
            <strong>Facilities:</strong>
            <ul>${location.facilities.map(facility => `<li>${facility}</li>`).join('')}</ul>
          </div>
        ` : ''}

        <div class="action-buttons">
          <button class="popup-btn navigate-btn" onclick="navigator.startNavigation('${location.id}')">
            🧭 Navigate Here
          </button>
          <button class="popup-btn details-btn" onclick="navigator.showLocationDetails('${location.id}')">
            ℹ️ More Details
          </button>
          ${location.floors && location.floors.length > 0 ? `
            <button class="popup-btn indoor-btn" onclick="navigator.showIndoorMap('${location.id}')">
              🏢 Indoor Map
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }

  private setupMapInteractions(): void {
    this.view.on('click', (event: any) => {
      this.view.hitTest(event).then((response: any) => {
        if (response.results.length) {
          const graphic = response.results.find((result: any) => result.graphic.layer === this.graphicsLayer);
          if (graphic) {
            const locationId = graphic.graphic.attributes.locationId;
            this.selectLocationById(locationId);
          }
        }
      });
    });
  }

  // Public methods for UI interactions
  public setView(view: 'map' | 'directory' | 'navigation' | 'indoor'): void {
    this.currentView = view;
  }

  public toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  public selectLocation(location: Location): void {
    this.selectedLocation = location;
    if (this.arcgisAvailable && this.view) {
      this.view.goTo({
        center: location.coordinates,
        zoom: 19
      });
      this.highlightLocation(location);
    }
  }

  public selectLocationById(locationId: string): void {
    const location = this.locations.find(l => l.id === locationId);
    if (location) {
      this.selectLocation(location);
    }
  }

  public selectProfessor(professor: Professor): void {
    this.selectedProfessor = professor;
    // Find the building/office location
    const building = this.locations.find(l => l.name.includes(professor.building));
    if (building) {
      this.selectLocation(building);
    }
  }

  public filterLocations(): void {
    const searchLower = this.searchTerm.toLowerCase();
    
    this.filteredLocations = this.locations.filter(location => {
      const matchesCategory = this.selectedCategory === 'all' || location.category === this.selectedCategory;
      const matchesSearch = !this.searchTerm || 
        location.name.toLowerCase().includes(searchLower) ||
        (location.description && location.description.toLowerCase().includes(searchLower)) ||
        (location.facilities && location.facilities.some(f => f.toLowerCase().includes(searchLower)));
      
      return matchesCategory && matchesSearch;
    });

    this.filteredProfessors = this.professors.filter(professor => {
      return !this.searchTerm ||
        professor.name.toLowerCase().includes(searchLower) ||
        professor.department.toLowerCase().includes(searchLower) ||
        (professor.researchAreas && professor.researchAreas.some(area => 
          area.toLowerCase().includes(searchLower)
        ));
    });

    if (this.arcgisAvailable) {
      this.addLocationMarkers();
    }
  }

  public onCategoryChange(): void {
    this.filterLocations();
  }

  public onSearchChange(): void {
    this.filterLocations();
  }

  public clearFilters(): void {
    this.selectedCategory = 'all';
    this.searchTerm = '';
    this.filterLocations();
  }

  private highlightLocation(location: Location): void {
    // Only highlight if map layers are available
    if (!this.highlightLayer) {
      console.log('Highlight layer not available, skipping location highlight');
      return;
    }

    this.highlightLayer.removeAll();

    const point = new this.Point({
      longitude: location.coordinates[0],
      latitude: location.coordinates[1]
    });

    const highlightSymbol = new this.SimpleMarkerSymbol({
      color: [255, 255, 0, 0.6],
      size: '24px',
      outline: {
        color: [255, 215, 0],
        width: 3
      }
    });

    const highlightGraphic = new this.Graphic({
      geometry: point,
      symbol: highlightSymbol
    });

    this.highlightLayer.add(highlightGraphic);

    // Remove highlight after 3 seconds
    setTimeout(() => {
      if (this.highlightLayer) {
        this.highlightLayer.removeAll();
      }
    }, 3000);
  }

  // Navigation methods
  public toggleNavigationMode(): void {
    this.navigationMode = !this.navigationMode;
    if (!this.navigationMode) {
      this.clearNavigation();
    }
  }

  public setNavigationStart(location: Location): void {
    this.startLocation = location;
    if (this.startLocation && this.endLocation) {
      this.calculateRoute();
    }
  }

  public setNavigationEnd(location: Location): void {
    this.endLocation = location;
    if (this.startLocation && this.endLocation) {
      this.calculateRoute();
    }
  }

  // Template event handlers for select dropdowns
  public onNavigationStartChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    const locationIndex = parseInt(target.value, 10);
    if (!isNaN(locationIndex) && this.locations[locationIndex]) {
      this.setNavigationStart(this.locations[locationIndex]);
    }
  }

  public onNavigationEndChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    const locationIndex = parseInt(target.value, 10);
    if (!isNaN(locationIndex) && this.locations[locationIndex]) {
      this.setNavigationEnd(this.locations[locationIndex]);
    }
  }

  // Helper method for category selection
  public onCategorySelectChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.selectedCategory = target.value;
    this.onCategoryChange();
  }

  // Helper method for search input
  public onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchTerm = target.value;
    this.onSearchChange();
  }

  public startNavigation(locationId: string): void {
    const location = this.locations.find(l => l.id === locationId);
    if (location) {
      this.navigationMode = true;
      this.endLocation = location;
      this.currentView = 'navigation';
      
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            // Use current location as start point
            this.calculateRouteFromCurrentLocation(position, location);
          },
          (error) => {
            console.error('Geolocation error:', error);
            // Fallback to campus center
            this.startLocation = this.locations[0];
            this.calculateRoute();
          }
        );
      }
    }
  }

  private async loadRoutingModules(): Promise<void> {
    if (this.RouteTask && this.RouteParameters && this.FeatureSet) {
      return; // Already loaded
    }

    try {
      // Try to load routing modules - these may not be available in all ArcGIS installations
      console.warn('Advanced routing modules not available in this ArcGIS version, using simplified routing');
      
      // Set routing classes to null since they're not available
      this.RouteTask = null;
      this.RouteParameters = null;
      this.FeatureSet = null;
    } catch (error) {
      console.warn('Routing modules not available:', error);
    }
  }

  public async calculateRoute(): Promise<void> {
    if (!this.startLocation || !this.endLocation) {
      console.warn('Cannot calculate route: missing start or end location');
      return;
    }
    
    if (!this.arcgisAvailable) {
      console.warn('Cannot calculate route: ArcGIS not available');
      return;
    }

    if (!this.routeLayer) {
      console.warn('Cannot calculate route: map layers not initialized');
      return;
    }

    try {
      // Load routing modules if needed
      await this.loadRoutingModules();
      
      this.routeLayer.removeAll();

      // Create route line (simplified - in production use RouteTask if available)
      const routeLine = new this.Polyline({
        paths: [[
          this.startLocation.coordinates,
          this.endLocation.coordinates
        ]]
      });

      const routeSymbol = new this.SimpleLineSymbol({
        color: [51, 122, 183],
        width: 4
      });

      const routeGraphic = new this.Graphic({
        geometry: routeLine,
        symbol: routeSymbol
      });

      this.routeLayer.add(routeGraphic);

      // Generate navigation steps
      this.generateNavigationSteps();

      // Zoom to route extent
      if (this.view) {
        this.view.goTo([this.startLocation.coordinates, this.endLocation.coordinates]);
      }

    } catch (error) {
      console.error('Route calculation failed:', error);
    }
  }

  private calculateRouteFromCurrentLocation(position: GeolocationPosition, destination: Location): void {
    const currentLocation: Location = {
      id: 'current-location',
      name: 'Your Location',
      category: 'other',
      coordinates: [position.coords.longitude, position.coords.latitude]
    };

    this.startLocation = currentLocation;
    this.calculateRoute();
  }

  private generateNavigationSteps(): void {
    if (!this.startLocation || !this.endLocation) return;

    // Simple navigation steps generation (in production, use proper routing service)
    this.navigationSteps = [
      {
        instruction: `Start at ${this.startLocation.name}`,
        landmark: this.startLocation.name
      },
      {
        instruction: 'Head towards main campus',
        distance: this.calculateDistance(this.startLocation.coordinates, this.endLocation.coordinates)
      },
      {
        instruction: `Arrive at ${this.endLocation.name}`,
        landmark: this.endLocation.name
      }
    ];
  }

  private calculateDistance(coord1: [number, number], coord2: [number, number]): number {
    const R = 6371000; // Earth's radius in meters
    const lat1 = coord1[1] * Math.PI / 180;
    const lat2 = coord2[1] * Math.PI / 180;
    const deltaLat = (coord2[1] - coord1[1]) * Math.PI / 180;
    const deltaLng = (coord2[0] - coord1[0]) * Math.PI / 180;

    const a = Math.sin(deltaLat/2) * Math.sin(deltaLat/2) +
            Math.cos(lat1) * Math.cos(lat2) *
            Math.sin(deltaLng/2) * Math.sin(deltaLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return Math.round(R * c);
  }

  public clearNavigation(): void {
    this.startLocation = null;
    this.endLocation = null;
    this.currentRoute = null;
    this.navigationSteps = [];
    
    // Only clear route layer if it exists
    if (this.routeLayer) {
      this.routeLayer.removeAll();
    }
  }

  // Indoor mapping methods
  public showIndoorMap(locationId: string): void {
    const location = this.locations.find(l => l.id === locationId);
    if (location && location.floors && location.floors.length > 0) {
      this.selectedBuilding = location;
      this.selectedFloor = 1;
      this.floorPlan = location.floors[0];
      this.indoorMode = true;
      this.currentView = 'indoor';
    }
  }

  public selectFloor(floorNumber: number): void {
    if (this.selectedBuilding && this.selectedBuilding.floors) {
      const floor = this.selectedBuilding.floors.find(f => f.floor === floorNumber);
      if (floor) {
        this.selectedFloor = floorNumber;
        this.floorPlan = floor;
      }
    }
  }

  public exitIndoorMode(): void {
    this.indoorMode = false;
    this.selectedBuilding = null;
    this.floorPlan = null;
    this.currentView = 'map';
  }

  // Utility methods
  public showLocationDetails(locationId: string): void {
    const location = this.locations.find(l => l.id === locationId);
    if (location) {
      this.selectedLocation = location;
      // Could open a detailed modal or navigate to details view
    }
  }

  public getDirections(location: Location): void {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${location.coordinates[1]},${location.coordinates[0]}`;
    window.open(url, '_blank');
  }

  public contactLocation(location: Location): void {
    if (location.phone) {
      window.location.href = `tel:${location.phone}`;
    }
  }

  public visitWebsite(location: Location): void {
    if (location.website) {
      window.open(location.website, '_blank');
    }
  }

  public contactProfessor(professor: Professor): void {
    if (professor.email) {
      window.location.href = `mailto:${professor.email}`;
    }
  }

  public getCategoryLocations(category: string): Location[] {
    return this.locations.filter(location => location.category === category);
  }

  public getProfessorsByDepartment(department: string): Professor[] {
    return this.professors.filter(prof => prof.department === department);
  }

  public searchLocations(query: string): Location[] {
    const searchLower = query.toLowerCase();
    return this.locations.filter(location =>
      location.name.toLowerCase().includes(searchLower) ||
      (location.description && location.description.toLowerCase().includes(searchLower)) ||
      (location.facilities && location.facilities.some(f => f.toLowerCase().includes(searchLower)))
    );
  }

  // Map control methods
  public zoomToLocation(location: Location): void {
    if (this.view) {
      this.view.goTo({
        center: location.coordinates,
        zoom: 19
      });
    }
  }

  public zoomToCampus(): void {
    if (this.view) {
      this.view.goTo({
        center: [-71.8243, 42.2507],
        zoom: 17
      });
    }
  }

  public getCurrentLocation(): void {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by this browser.');
      return;
    }

    if (!this.view) {
      console.warn('Map not available for location display');
      // Still try to get location but can't show it on map
      navigator.geolocation.getCurrentPosition(
        (position) => {
          console.log('Current location:', position.coords.latitude, position.coords.longitude);
          alert(`Your location: ${position.coords.latitude.toFixed(6)}, ${position.coords.longitude.toFixed(6)}`);
        },
        (error) => {
          console.error('Geolocation error:', error);
          alert('Unable to get your current location. Please check location permissions.');
        }
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.view.goTo({
          center: [position.coords.longitude, position.coords.latitude],
          zoom: 18
        });
        
        // Add current location marker only if highlight layer exists
        if (this.highlightLayer) {
          const currentPoint = new this.Point({
            longitude: position.coords.longitude,
            latitude: position.coords.latitude
          });

          const currentLocationSymbol = new this.SimpleMarkerSymbol({
            color: [0, 122, 255],
            size: '12px',
            outline: {
              color: [255, 255, 255],
              width: 2
            }
          });

          const currentLocationGraphic = new this.Graphic({
            geometry: currentPoint,
            symbol: currentLocationSymbol
          });

          this.highlightLayer.removeAll();
          this.highlightLayer.add(currentLocationGraphic);
        }
      },
      (error) => {
        console.error('Geolocation error:', error);
        alert('Unable to get your current location. Please check location permissions.');
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000
      }
    );
  }

  // Emergency and accessibility methods
  public findNearestAccessibleEntrance(location: Location): Location[] {
    // In a real implementation, this would find the nearest accessible entrances
    return this.locations.filter(l => l.accessibility && l.category !== 'parking').slice(0, 3);
  }

  public findNearestParking(location: Location): Location[] {
    return this.locations
      .filter(l => l.category === 'parking')
      .sort((a, b) => {
        const distanceA = this.calculateDistance(location.coordinates, a.coordinates);
        const distanceB = this.calculateDistance(location.coordinates, b.coordinates);
        return distanceA - distanceB;
      })
      .slice(0, 3);
  }

  public findNearestRestroom(location: Location): Amenity[] {
    // Find restrooms in nearby buildings
    const nearbyBuildings = this.locations
      .filter(l => l.floors && l.floors.length > 0)
      .sort((a, b) => {
        const distanceA = this.calculateDistance(location.coordinates, a.coordinates);
        const distanceB = this.calculateDistance(location.coordinates, b.coordinates);
        return distanceA - distanceB;
      })
      .slice(0, 3);

    const restrooms: Amenity[] = [];
    nearbyBuildings.forEach(building => {
      building.floors?.forEach(floor => {
        const floorRestrooms = floor.amenities.filter(amenity => amenity.type === 'restroom');
        restrooms.push(...floorRestrooms);
      });
    });

    return restrooms.slice(0, 5);
  }

  // Favorites and history (would typically be stored in localStorage or user profile)
  public toggleFavorite(location: Location): void {
    // Implementation for favorite locations
    console.log('Toggle favorite for:', location.name);
  }

  public getRecentSearches(): string[] {
    // Return recent search history
    return [];
  }

  public addToSearchHistory(query: string): void {
    // Add search query to history
    console.log('Adding to search history:', query);
  }
}