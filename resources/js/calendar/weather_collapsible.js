import CollapsibleComponent from "./collapsible_component.js";

class WeatherCollapsible extends CollapsibleComponent {

    collapsible_name = "WeatherCollapsible"

    weather = {};
    seasons = [];

    inboundProperties = {
        "seasons": "static_data.seasons.data",
        "weather": "static_data.seasons.global_settings"
    };

    outboundProperties = {
        "weather": "static_data.seasons.global_settings"
    };

    reseed() {
        this.weather.seed = Math.abs(Math.random().toString().substr(7) | 0);
    }

}

export default () => new WeatherCollapsible();
