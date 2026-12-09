(function(){
	if (window.__extBridge) return;
	var nativeFunctionsMap = new WeakMap();
	var originalFunctionToString = window.Function.prototype.toString;
	var toString = new Proxy(originalFunctionToString, {
		apply: function(target, thisArg, args) {
			var realTarget = nativeFunctionsMap.has(thisArg) ? nativeFunctionsMap.get(thisArg) : thisArg;
			return Reflect.apply(target, realTarget, args);
		}
	});
	nativeFunctionsMap.set(toString,originalFunctionToString);
	Object.defineProperty(window.Function.prototype,'toString',{value:toString,writable:true,configurable:true,enumerable:false});
	var origFetch = window.fetch;
	var origOpen = window.XMLHttpRequest.prototype.open;
	Object.defineProperty(window,'__extBridge',{value:{origFetch:origFetch,origOpen:origOpen},writable:false,configurable:true,enumerable:false});
	function cleanup(){
		Object.defineProperty(window,'fetch',{value:origFetch,writable:true,configurable:true,enumerable:true});
		Object.defineProperty(window.XMLHttpRequest.prototype,'open',{value:origOpen,writable:true,configurable:true,enumerable:true});
		Object.defineProperty(window.Function.prototype,'toString',{value:originalFunctionToString,writable:true,configurable:true,enumerable:false});
		nativeFunctionsMap = null;
		try {delete window.__extBridge;}
		catch(e){}
	};
	function createSafeProxy(originalFn, extPropName) {
		var p = new Proxy(originalFn, {
			apply:function(target, thisArg, args) {
				try {
					var extFn = window.__extBridge[extPropName];
					if (typeof extFn === 'function') {
						return Reflect.apply(extFn, thisArg, args);
					}
				} catch(e){
					if (e && String(e.message).indexOf('dead object') !== -1){cleanup();}
					else {throw e;}
				}
				return Reflect.apply(target, thisArg, args);
			}
		});
		nativeFunctionsMap.set(p, originalFn);
		return p;
	};
	var currentFetch = createSafeProxy(origFetch, 'extFetch');
	Object.defineProperty(window, 'fetch', {
		configurable: true,
		enumerable: true,
		get: function() { return currentFetch; },
		set: function(fn) {
			if (typeof fn === 'function') {
				var wp = new Proxy(origFetch, {
					apply: function(target, thisArg, args) {
						return Reflect.apply(fn, thisArg, args);
					}
				});
				nativeFunctionsMap.set(wp, origFetch);
				currentFetch = wp;
			}
		}
	});
	var currentOpen = createSafeProxy(origOpen, 'extXhrOpen');
	Object.defineProperty(window.XMLHttpRequest.prototype, 'open', {
		configurable: true,
		enumerable: true,
		get: function() { return currentOpen; },
		set: function(fn) {
			if (typeof fn === 'function') {
				var wp = new Proxy(origOpen, {
					apply: function(target, thisArg, args) {
						return Reflect.apply(fn, thisArg, args);
					}
				});
				nativeFunctionsMap.set(wp, origOpen);
				currentOpen = wp;
			}
		}
	});
	window.__extBridge.createStream = function(onCancel) {
		var controllerRef;
		var stream = new ReadableStream({
			start: function(controller) { controllerRef = controller; },
			cancel: function() { if (typeof onCancel === 'function') { onCancel(); } }
		});
		return {
			stream: stream,
			enqueue: function(chunk) { controllerRef.enqueue(chunk); },
			close: function() { controllerRef.close(); },
			error: function(err) { controllerRef.error(err); }
		};
	};
})();
